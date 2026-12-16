//! Evidence for claims in a compiled graph. The plan lives in the reviewed spec.
//! A producer can report observations but cannot add scopes or change acceptance rules.

mod evaluate;

use std::collections::{BTreeMap, BTreeSet};

use serde::{Deserialize, Serialize};
use serde_with::{DefaultOnNull, serde_as};

use crate::{Diagnostic, Entity, MergedImplBinding, Rule, VerifierRef};

/// One separately falsifiable property, identified within the bound entity.
#[serde_as]
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Obligation {
    pub id: String,
    pub property: String,
    pub scopes: Vec<String>,
    #[serde(default)]
    pub critical: bool,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    #[serde_as(deserialize_as = "DefaultOnNull")]
    pub requires: Vec<Verification>,
}

/// The reviewed reason that a particular check can support the property.
#[serde_as]
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Verification {
    pub verifier: VerifierRef,
    pub method: String,
    pub argument: String,
    #[serde(default)]
    pub independent_review: bool,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    #[serde_as(deserialize_as = "DefaultOnNull")]
    pub mutations: Vec<String>,
}

impl Obligation {
    /// A different argument or anchor purpose changes the explanation, not the check.
    pub(crate) fn retains(&self, old: &Self) -> bool {
        self.id == old.id
            && self.property == old.property
            && (self.critical || !old.critical)
            && old.scopes.iter().all(|scope| self.scopes.contains(scope))
            && old.requires.iter().all(|prior| {
                self.requires.iter().any(|next| {
                    next.method == prior.method
                        && next.verifier.to_string() == prior.verifier.to_string()
                        && (next.independent_review || !prior.independent_review)
                        && prior.mutations.iter().all(|m| next.mutations.contains(m))
                })
            })
    }
}

fn identifier(s: &str) -> bool {
    !s.is_empty() && s.trim() == s && !s.chars().any(char::is_control)
}

fn unique_names(names: &[String]) -> bool {
    names.iter().all(|s| identifier(s)) && names.windows(2).all(|pair| pair[0] != pair[1])
}

/// Merge before validating so duplicate IDs in different files are diagnosed too.
pub(crate) fn bind_obligations(
    entity: &Entity,
    binding: &mut MergedImplBinding,
    diagnostics: &mut Vec<Diagnostic>,
) {
    if binding.obligations.is_empty() {
        return;
    }
    let mut invalid = |id: &str, reason: &str| {
        diagnostics.push(
            Diagnostic::new(
                Rule::SpecInvalidBind,
                format!("{} obligation {id:?}: {reason}", entity.key),
            )
            .with_entity(entity.key.clone())
            .with_loc(entity.loc.clone()),
        );
    };
    let mut ids = BTreeSet::new();
    for obligation in &mut binding.obligations {
        let id = &obligation.id;
        if !identifier(id) || !ids.insert(id) {
            invalid(id, "expected a unique nonempty id");
        }
        if obligation.property.trim().is_empty() {
            invalid(id, "property must describe an observable condition");
        }
        obligation.scopes.sort();
        if obligation.scopes.is_empty() || !unique_names(&obligation.scopes) {
            invalid(id, "expected distinct, nonempty scope names");
        }
        let mut checks = BTreeSet::new();
        for check in &mut obligation.requires {
            let anchor = check.verifier.to_string();
            if !identifier(&check.method)
                || !identifier(&check.verifier.display_target())
                || check.argument.trim().is_empty()
            {
                invalid(id, "each check needs a verifier, method and argument");
            }
            if !checks.insert((anchor, &check.method)) {
                invalid(id, "duplicate verifier and method");
            }
            check.mutations.sort();
            if !unique_names(&check.mutations) {
                invalid(id, "expected distinct, nonempty mutation names");
            }
        }
        obligation.requires.sort();
    }
    binding.obligations.sort();
    // One anchor may support several properties. Resolve and lock it once, even if the
    // plan and an explicit verified_by entry describe its purpose differently.
    let mut anchors: BTreeSet<_> = binding
        .verified_by
        .iter()
        .map(ToString::to_string)
        .collect();
    for check in binding.obligations.iter().flat_map(|o| &o.requires) {
        if anchors.insert(check.verifier.to_string()) {
            binding.verified_by.push(check.verifier.clone());
        }
    }
}

/// Import format for CI or another producer. Each record is a link between an artifact
/// and one exact (claim, obligation, scope, verifier, method) in the reviewed plan.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct EvidenceBundle {
    #[cfg_attr(feature = "schema", schemars(range(min = 1, max = 1)))]
    pub version: u32,
    /// Capture the current assurance revision before running verification.
    pub revision: String,
    pub records: Vec<EvidenceRecord>,
}

#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct EvidenceRecord {
    pub claim: String,
    pub obligation: String,
    pub scope: String,
    pub verifier: String,
    pub method: String,
    pub result: EvidenceResult,
    pub artifact: String,
    pub producer: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub reviewer: Option<String>,
    #[serde(
        default,
        skip_serializing_if = "BTreeMap::is_empty",
        deserialize_with = "serde_with::rust::maps_duplicate_key_is_error::deserialize"
    )]
    pub mutations: BTreeMap<String, MutationResult>,
}

#[derive(
    Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize, strum::Display,
)]
#[serde(rename_all = "snake_case")]
#[strum(serialize_all = "snake_case")]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub enum EvidenceResult {
    Supports,
    Refutes,
    Inconclusive,
}

#[derive(
    Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize, strum::Display,
)]
#[serde(rename_all = "snake_case")]
#[strum(serialize_all = "snake_case")]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub enum MutationResult {
    Killed,
    Survived,
    Inconclusive,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, strum::Display)]
#[serde(rename_all = "snake_case")]
#[strum(serialize_all = "snake_case")]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub enum EvidenceValidity {
    Current,
    Stale,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, strum::Display)]
#[serde(rename_all = "snake_case")]
#[strum(serialize_all = "snake_case")]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub enum AssuranceStatus {
    Unverified,
    Inconclusive,
    PartiallyVerified,
    VerifiedWithinScope,
    Refuted,
    ConflictingEvidence,
}

/// A failed check of the verifier is a gap in support, not a counterexample to the product.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, strum::Display)]
#[serde(rename_all = "snake_case")]
#[strum(serialize_all = "snake_case")]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub enum EvidenceGap {
    MissingEvidence,
    IndependentReviewRequired,
    MutationNotKilled,
    MutationSurvived,
    ChallengedAssumption,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Observation {
    pub revision: String,
    pub validity: EvidenceValidity,
    pub record: EvidenceRecord,
}

/// The indices are zero-based positions in the report's sorted, deduplicated observations.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct VerificationAssessment {
    pub verifier: String,
    pub method: String,
    pub argument: String,
    pub independent_review: bool,
    pub mutations: Vec<String>,
    pub status: AssuranceStatus,
    pub gaps: Vec<EvidenceGap>,
    pub observations: Vec<usize>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ScopeAssessment {
    pub scope: String,
    pub status: AssuranceStatus,
    pub checks: Vec<VerificationAssessment>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ObligationAssessment {
    pub id: String,
    pub property: String,
    pub critical: bool,
    pub status: AssuranceStatus,
    pub scopes: Vec<ScopeAssessment>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ClaimAssessment {
    pub claim: String,
    pub statement: String,
    pub critical: bool,
    /// Explicit limits from impl.Gap. They remain visible even when all planned cases pass.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub declared_gaps: Vec<String>,
    pub assumptions: Vec<String>,
    pub challenged_assumptions: Vec<String>,
    pub status: AssuranceStatus,
    pub obligations: Vec<ObligationAssessment>,
}

/// Scope counts are per distinct (claim, obligation, scope), never per test run.
#[derive(Debug, Default, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct AssuranceCoverage {
    pub claims: usize,
    pub undeclared_claims: usize,
    pub obligations: usize,
    pub scopes: usize,
    pub evaluated_scopes: usize,
    pub supported_scopes: usize,
    pub refuted_scopes: usize,
    pub conflicting_scopes: usize,
    pub critical_gaps: usize,
    pub stale_records: usize,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct AssuranceReport {
    pub revision: String,
    pub context: String,
    pub require_complete: bool,
    pub passed: bool,
    pub coverage: AssuranceCoverage,
    pub claims: Vec<ClaimAssessment>,
    pub observations: Vec<Observation>,
}
