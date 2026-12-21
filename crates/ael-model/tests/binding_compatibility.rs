use ael_model::{ImplBinding, MergedImplBinding};
use serde_json::{Value, json};

fn previous_fields() -> Value {
    json!({
        "verified_by": [{"kind":"symbol", "name":"includes_pilot"}],
        "unverified": [{"reason":"Cancellation is outside this check."}]
    })
}

#[test]
fn reading_earlier_json_preserves_verifiers_and_limits_without_inventing_support() {
    let mut raw = previous_fields();
    raw["target"] = json!({"kind":"requirement", "id":"orders"});
    let binding: ImplBinding = serde_json::from_value(raw).unwrap();
    let merged: MergedImplBinding = serde_json::from_value(previous_fields()).unwrap();
    assert_eq!(binding.verifiers, merged.verifiers);
    assert_eq!(binding.gaps, merged.gaps);
    assert!(binding.obligations.is_empty() && merged.obligations.is_empty());

    for current in [
        serde_json::to_value(binding).unwrap(),
        serde_json::to_value(merged).unwrap(),
    ] {
        assert_eq!(current["verifiers"], previous_fields()["verified_by"]);
        assert_eq!(current["gaps"], previous_fields()["unverified"]);
        assert!(current.get("verified_by").is_none());
        assert!(current.get("unverified").is_none());
    }
}

#[test]
fn conflicting_binding_names_do_not_silently_drop_verifiers_or_gaps() {
    for key in ["verifiers", "gaps"] {
        let mut fields = previous_fields();
        fields[key] = json!([]);
        assert!(serde_json::from_value::<MergedImplBinding>(fields.clone()).is_err());
        fields["target"] = json!({"kind":"requirement", "id":"orders"});
        assert!(serde_json::from_value::<ImplBinding>(fields).is_err());
    }
}
