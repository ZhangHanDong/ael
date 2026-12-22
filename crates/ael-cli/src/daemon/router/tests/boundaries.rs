//! Exercise the same routers that serve the Workbench and local CLI.
use super::*;
use crate::daemon::protocol::ApiErrorCode;
use ael_engine::{CheckReport, SourceSlice};
use ael_model::Rule;
use std::collections::BTreeSet;

#[tokio::test]
async fn named_workspaces_keep_paths_and_check_caches_separate() {
    let home = fixture_repo();
    let left = fixture_repo();
    let right = fixture_repo();
    left.write("src/lib.rs", "pub fn tick() { /* left */ }\n");
    right.write("src/lib.rs", "pub fn missing() { /* right */ }\n");
    std::os::unix::fs::symlink(right.root(), left.path("sibling")).unwrap();
    let state = Arc::new(
        test_state(&home, Path::new(UNUSED_SOCKET), None, true).with_named_workspaces(
            BTreeMap::from([
                ("left".into(), left.root().canonicalize().unwrap()),
                ("right".into(), right.root().canonicalize().unwrap()),
            ]),
        ),
    );
    let (addr, server) = serve_http(&state).await;

    async fn probe(addr: SocketAddr, name: &str, line: &str, broken: bool) {
        let source = format!("/api/w/{name}/source?file=src/lib.rs&start=1&end=1");
        let check = format!("/api/w/{name}/check?assurance=true");
        let (slice, result) = tokio::join!(
            get_api_json::<SourceSlice>(addr, &source, 200),
            get_api_json::<CheckReport>(addr, &check, 200),
        );
        assert_eq!(slice.file, "src/lib.rs");
        assert_eq!(slice.lines, [line]);
        assert_eq!(
            result
                .diagnostics()
                .iter()
                .any(|d| d.rule == Rule::BindBrokenAnchor),
            broken
        );
        assert_eq!(result.evaluated().unwrap().assurance.is_none(), broken);
    }
    for _ in 0..2 {
        tokio::join!(
            probe(addr, "left", "pub fn tick() { /* left */ }", false),
            probe(addr, "right", "pub fn missing() { /* right */ }", true),
            probe(addr, "self", "pub fn tick() {}", false),
        );
    }
    // Reverse the verdicts without changing a single path.
    left.write("src/lib.rs", "pub fn changed() {}\n");
    right.write("src/lib.rs", "pub fn tick() { /* fixed */ }\n");
    probe(addr, "right", "pub fn tick() { /* fixed */ }", false).await;
    probe(addr, "left", "pub fn changed() {}", true).await;
    let denied: ApiErrorEnvelope = get_api_json(
        addr,
        "/api/w/left/source?file=sibling/src/lib.rs&start=1&end=1",
        400,
    )
    .await;
    assert_eq!(denied.error.code, ApiErrorCode::InvalidInput);
    assert!(!denied.error.message.contains("fixed"));
    let unknown: ApiErrorEnvelope =
        get_api_json(addr, "/api/w/unknown/check?assurance=true", 404).await;
    assert_eq!(unknown.error.code, ApiErrorCode::UnknownWorkspace);
    server.abort();
}

#[tokio::test]
async fn every_control_route_is_local_only_in_api_and_workbench_modes() {
    let repo = fixture_repo();
    let local = serve_uds(&repo);
    let socket = local._sock_dir.path().join("ael.sock");
    let uds = reqwest::Client::builder()
        .unix_socket(socket)
        .no_proxy()
        .build()
        .unwrap();
    let http = reqwest::Client::builder().no_proxy().build().unwrap();
    let paths: BTreeSet<_> = control_routes().into_iter().map(|(path, _)| path).collect();
    // Catch accidentally deleting a control as well as exposing a new one.
    assert!(paths.is_superset(&BTreeSet::from([
        "/_daemon/health",
        "/_daemon/shutdown",
        CheckOptions::PATH,
        CliPinRequest::PATH,
        CliDiffRequest::PATH,
        CliShowRequest::PATH,
        CliMapRequest::PATH,
        CliContractsRequest::PATH,
        CliContextRequest::PATH,
        CliHistoryRequest::PATH,
        VetOptions::PATH,
        CliScanRequest::PATH,
        CliScanJsonlRequest::PATH,
        CliAnchorScanRequest::PATH,
    ])));
    // Probe the local router without actually issuing a shutdown or writing pins.
    for &path in &paths {
        let response = uds
            .request(Method::OPTIONS, format!("http://localhost{path}"))
            .send()
            .await
            .unwrap();
        assert_eq!(response.status(), StatusCode::METHOD_NOT_ALLOWED, "{path}");
        let allow = response.headers()[header::ALLOW].to_str().unwrap();
        let method = if path == "/_daemon/health" {
            "GET"
        } else {
            "POST"
        };
        assert!(allow.split(',').any(|m| m.trim() == method), "{path}");
    }
    for api_only in [true, false] {
        let state = Arc::new(test_state(&repo, Path::new(UNUSED_SOCKET), None, api_only));
        let (addr, server) = serve_http(&state).await;
        let base = format!("http://{addr}");
        let fallback = http
            .get(format!("{base}/unregistered"))
            .send()
            .await
            .unwrap();
        let status = fallback.status();
        let content = fallback.bytes().await.unwrap();
        for &path in &paths {
            let url = format!("{base}{path}");
            let post = http
                .post(&url)
                .header(header::CONTENT_TYPE, "application/json")
                .body("{}")
                .send()
                .await
                .unwrap();
            assert_eq!(post.status(), StatusCode::METHOD_NOT_ALLOWED, "{path}");
            let get = http.get(&url).send().await.unwrap();
            // A SPA fallback can return 200. Only the same static page is acceptable.
            assert_eq!(get.status(), status, "{path}");
            if status.is_success() {
                assert!(
                    get.headers()[header::CONTENT_TYPE]
                        .to_str()
                        .unwrap()
                        .starts_with("text/html")
                );
            }
            assert_eq!(get.bytes().await.unwrap(), content, "{path}");
        }
        assert!(!repo.path(".ael/ael.pins").exists());
        let _: Value = get_api_json(addr, "/api/workspaces", 200).await;
        server.abort();
    }
}
