//! Exercise the public projection for each root kind independently.
use std::collections::BTreeSet;

use ael_engine::{BoundWorkspace, ContextBuilder, ContextOptions, ContextScope};
use ael_model::{Entity, EntityKey, EntityKind, Graph};
use ael_testkit::TestRepo;
use serde_json::{Value, json};

fn fixture(key: &EntityKey, mut fields: Value) -> Entity {
    if key.kind == EntityKind::Constraint {
        fields["category"] = json!("compatibility");
    }
    fields["kind"] = json!(key.kind);
    fields["id"] = json!(key.id);
    fields["title"] = json!("Root");
    fields["statement"] = json!("Retain the requested entity.");
    Entity::from_raw_map(fields.as_object().unwrap().clone()).unwrap()
}

#[test]
fn every_root_kind_keeps_its_direct_obligations_in_both_projections() {
    use EntityKind::*;
    let repo = TestRepo::non_git();
    let owner = EntityKey::new(Component, "root");
    let mut entities = Vec::new();
    let mut cases = Vec::new();
    // Give every root a private pair of obligations. A global unscoped
    // invariant or one shared by all roots would mask projection omissions.
    for kind in EntityKind::ALL {
        let id = match kind {
            State | Operation | Config => "root::item",
            _ => "root",
        };
        let root = EntityKey::new(kind, id);
        let fields = match kind {
            State => json!({"component": owner, "form": "store"}),
            Operation => json!({"component": owner}),
            Config => json!({"component": owner, "set_at":"boot", "values":["off","on"]}),
            Interface => json!({"mechanism":"wire"}),
            Flow => json!({"mode": "pipeline"}),
            Measure => json!({"scope":[owner],"unit":"ms"}),
            Constraint | Invariant => json!({"scope":[owner]}),
            Component | Requirement | Decision | Tradeoff | Assumption => json!({}),
        };
        entities.push(fixture(&root, fields));
        let obligations = [Invariant, Constraint].map(|item| {
            let key = EntityKey::new(item, format!("applies_to_{kind}"));
            entities.push(fixture(&key, json!({"scope": [root]})));
            key
        });
        cases.push((root, obligations));
    }
    let unrelated = EntityKey::new(Component, "other");
    let noise = EntityKey::new(Invariant, "unrelated");
    entities.push(fixture(&unrelated, json!({})));
    entities.push(fixture(&noise, json!({"scope": [unrelated]})));
    let graph = Graph::build(entities, vec![]);
    let index = ael_langs::builtins().new_index();
    let bound = BoundWorkspace::new(repo.root(), &graph, &index);
    for scope in [ContextScope::Essential, ContextScope::Full] {
        let project = |queries: &[String]| {
            ContextBuilder::new(
                &bound,
                ContextOptions {
                    scope,
                    snippets: None,
                },
            )
            .build(queries)
        };
        for (root, obligations) in &cases {
            let env = project(&[root.to_string()]);
            assert_eq!(env.roots.iter().collect::<Vec<_>>(), [root], "{scope:?}");
            let keys: BTreeSet<_> = env.entities.iter().map(|e| &e.key).collect();
            for key in std::iter::once(root).chain(obligations) {
                assert!(keys.contains(key), "{scope:?} {root} lost {key}");
            }
            assert!(!keys.contains(&noise), "{scope:?} {root} included {noise}");
        }
        let mut queries: Vec<_> = cases.iter().map(|(root, _)| root.to_string()).collect();
        queries.push(owner.to_string());
        let env = project(&queries);
        let expected: BTreeSet<_> = cases.iter().map(|(root, _)| root).collect();
        assert_eq!(env.roots.len(), expected.len());
        assert_eq!(env.roots.iter().collect::<BTreeSet<_>>(), expected);
        let keys: BTreeSet<_> = env.entities.iter().map(|e| &e.key).collect();
        for (root, pair) in &cases {
            assert!(keys.contains(root) && pair.iter().all(|key| keys.contains(key)));
        }
        assert!(!keys.contains(&noise));
    }
}
