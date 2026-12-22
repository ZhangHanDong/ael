//! Deterministic assessment over the declared obligations, independent of the test runner.

use super::*;
use crate::{
    AssumptionStatus, EdgeRel, EntityKind, Graph, InvariantCategory, RuleCategory, Severity,
};
use AssuranceStatus::{
    ConflictingEvidence, Inconclusive, PartiallyVerified, Refuted, Unverified, VerifiedWithinScope,
};

/// Sections of the plan selected by one observation. Missing fields never imply a wildcard.
type CheckKey = (String, String, String, String, String);

impl EvidenceRecord {
    fn key(&self) -> CheckKey {
        (
            self.claim.clone(),
            self.obligation.clone(),
            self.scope.clone(),
            self.verifier.clone(),
            self.method.clone(),
        )
    }

    fn validate(&self) -> Result<(), String> {
        for (field, value) in [
            ("claim", &self.claim),
            ("obligation", &self.obligation),
            ("scope", &self.scope),
            ("verifier", &self.verifier),
            ("method", &self.method),
            ("artifact", &self.artifact),
            ("producer", &self.producer),
        ] {
            if !identifier(value) {
                return Err(format!("invalid evidence {field}: {value:?}"));
            }
        }
        if self.reviewer.as_ref().is_some_and(|s| !identifier(s))
            || self.mutations.keys().any(|s| !identifier(s))
        {
            return Err(format!(
                "invalid reviewer or mutation name for {}",
                self.artifact
            ));
        }
        Ok(())
    }
}

struct EvidenceIndex {
    observations: Vec<Observation>,
    by_check: BTreeMap<CheckKey, Vec<usize>>,
}

impl EvidenceIndex {
    fn new(revision: &str, bundles: Vec<EvidenceBundle>) -> Result<Self, String> {
        let mut sorted = BTreeSet::new();
        for bundle in bundles {
            if bundle.version != 1 || !identifier(&bundle.revision) {
                return Err("expected evidence version 1 and a nonempty revision".into());
            }
            for record in bundle.records {
                record.validate()?;
                sorted.insert((bundle.revision.clone(), record));
            }
        }
        let mut observations = Vec::with_capacity(sorted.len());
        let mut by_check = BTreeMap::<_, Vec<usize>>::new();
        for (source, record) in sorted {
            let validity = if source == revision {
                EvidenceValidity::Current
            } else {
                EvidenceValidity::Stale
            };
            by_check
                .entry(record.key())
                .or_default()
                .push(observations.len());
            observations.push(Observation {
                revision: source,
                validity,
                record,
            });
        }
        Ok(Self {
            observations,
            by_check,
        })
    }

    fn check(
        &mut self,
        key: CheckKey,
        argument: &str,
        independent_review: bool,
        mutations: &[String],
        challenged: bool,
    ) -> Result<VerificationAssessment, String> {
        let observations = self.by_check.remove(&key).unwrap_or_default();
        let mut supports = false;
        let mut refutes = false;
        let mut current = false;
        let mut reviewed = false;
        let mut accepted = false;
        let mut survived = false;
        for &i in &observations {
            let observation = &self.observations[i];
            if observation.validity == EvidenceValidity::Stale {
                continue;
            }
            let record = &observation.record;
            current = true;
            for (name, result) in &record.mutations {
                if !mutations.contains(name) {
                    return Err(format!("undeclared mutation {name:?} for {key:?}"));
                }
                survived |= *result == MutationResult::Survived;
            }
            match record.result {
                EvidenceResult::Refutes => refutes = true,
                EvidenceResult::Inconclusive => {}
                EvidenceResult::Supports => {
                    supports = true;
                    let independent = record
                        .reviewer
                        .as_ref()
                        .is_some_and(|r| r != &record.producer);
                    if !independent_review || independent {
                        reviewed = true;
                        // Do not splice a review from one run onto the mutations of another.
                        accepted |= mutations.iter().all(|name| {
                            record.mutations.get(name) == Some(&MutationResult::Killed)
                        });
                    }
                }
            }
        }
        let mut gaps = Vec::new();
        if !current {
            gaps.push(EvidenceGap::MissingEvidence);
        }
        if supports && !reviewed {
            gaps.push(EvidenceGap::IndependentReviewRequired);
        }
        if survived {
            gaps.push(EvidenceGap::MutationSurvived);
        } else if reviewed && !accepted {
            gaps.push(EvidenceGap::MutationNotKilled);
        }
        if challenged {
            gaps.push(EvidenceGap::ChallengedAssumption);
        }
        let status = if refutes && supports {
            ConflictingEvidence
        } else if refutes {
            Refuted
        } else if accepted && gaps.is_empty() {
            VerifiedWithinScope
        } else if current {
            Inconclusive
        } else {
            Unverified
        };
        Ok(VerificationAssessment {
            verifier: key.3,
            method: key.4,
            argument: argument.to_owned(),
            independent_review,
            mutations: mutations.to_vec(),
            status,
            gaps,
            observations,
        })
    }

    fn assess_obligation(
        &mut self,
        claim: &str,
        plan: &Obligation,
        critical_claim: bool,
        challenged: bool,
    ) -> Result<ObligationAssessment, String> {
        let mut scopes = Vec::with_capacity(plan.scopes.len());
        for scope in &plan.scopes {
            let mut checks = Vec::with_capacity(plan.requires.len());
            for required in &plan.requires {
                let key = (
                    claim.to_owned(),
                    plan.id.clone(),
                    scope.clone(),
                    required.verifier.to_string(),
                    required.method.clone(),
                );
                checks.push(self.check(
                    key,
                    &required.argument,
                    required.independent_review,
                    &required.mutations,
                    challenged,
                )?);
            }
            scopes.push(ScopeAssessment {
                scope: scope.clone(),
                status: combine(checks.iter().map(|c| c.status)),
                checks,
            });
        }
        Ok(ObligationAssessment {
            id: plan.id.clone(),
            property: plan.property.clone(),
            critical: critical_claim || plan.critical,
            status: combine(scopes.iter().map(|s| s.status)),
            scopes,
        })
    }

    fn finish(self) -> Result<Vec<Observation>, String> {
        // Stale evidence can predate renamed or removed obligations. Retain it for audit.
        for (key, indices) in self.by_check {
            if indices
                .iter()
                .any(|&i| self.observations[i].validity == EvidenceValidity::Current)
            {
                return Err(format!("evidence has no matching declared check: {key:?}"));
            }
        }
        Ok(self.observations)
    }
}

/// Conjunction over required cases. A different passing scope never cancels a counterexample.
fn combine(statuses: impl Iterator<Item = AssuranceStatus>) -> AssuranceStatus {
    let mut supported = false;
    let mut missing = false;
    let mut inconclusive = false;
    let mut refuted = false;
    for status in statuses {
        match status {
            ConflictingEvidence => return ConflictingEvidence,
            Refuted => refuted = true,
            Inconclusive => inconclusive = true,
            Unverified => missing = true,
            PartiallyVerified => {
                missing = true;
                supported = true;
            }
            VerifiedWithinScope => supported = true,
        }
    }
    match (refuted, supported, missing, inconclusive) {
        (true, ..) => Refuted,
        (_, true, false, false) => VerifiedWithinScope,
        (_, true, ..) => PartiallyVerified,
        (_, _, _, true) => Inconclusive,
        _ => Unverified,
    }
}

impl AssuranceCoverage {
    // Derive totals from the verdict tree, never from the number of imported records.
    fn summarize(claims: &[ClaimAssessment], observations: &[Observation]) -> Self {
        let mut totals = Self {
            claims: claims.len(),
            stale_records: observations
                .iter()
                .filter(|e| e.validity == EvidenceValidity::Stale)
                .count(),
            ..Self::default()
        };
        for claim in claims {
            if claim.obligations.is_empty() {
                totals.undeclared_claims += 1;
                totals.critical_gaps += usize::from(claim.critical);
            }
            totals.obligations += claim.obligations.len();
            for obligation in &claim.obligations {
                totals.critical_gaps +=
                    usize::from(obligation.critical && obligation.status != VerifiedWithinScope);
                totals.scopes += obligation.scopes.len();
                for scope in &obligation.scopes {
                    match scope.status {
                        VerifiedWithinScope => totals.supported_scopes += 1,
                        Refuted => totals.refuted_scopes += 1,
                        ConflictingEvidence => totals.conflicting_scopes += 1,
                        _ => {}
                    }
                }
            }
        }
        totals.evaluated_scopes =
            totals.supported_scopes + totals.refuted_scopes + totals.conflicting_scopes;
        totals
    }

    fn passes(&self, require_complete: bool) -> bool {
        self.supported_scopes > 0
            && self.critical_gaps == 0
            && self.refuted_scopes == 0
            && self.conflicting_scopes == 0
            && (!require_complete
                || (self.undeclared_claims == 0 && self.supported_scopes == self.scopes))
    }
}

impl AssuranceReport {
    /// Replay immutable declarations using the same observation and verdict rules as Graph::assess.
    /// Existing verdicts, indices and counts are ignored. This makes no claim about a live checkout.
    ///
    /// # Errors
    /// Rejects malformed bundles and unmatched observations for the selected revision.
    pub fn replay(&self, bundles: Vec<EvidenceBundle>) -> Result<Self, String> {
        let mut evidence = EvidenceIndex::new(&self.revision, bundles)?;
        let mut claims = self.claims.clone();
        for claim in &mut claims {
            for obligation in &mut claim.obligations {
                for scope in &mut obligation.scopes {
                    for check in &mut scope.checks {
                        let key = (
                            claim.claim.clone(),
                            obligation.id.clone(),
                            scope.scope.clone(),
                            check.verifier.clone(),
                            check.method.clone(),
                        );
                        *check = evidence.check(
                            key,
                            &check.argument,
                            check.independent_review,
                            &check.mutations,
                            !claim.challenged_assumptions.is_empty(),
                        )?;
                    }
                    scope.status = combine(scope.checks.iter().map(|c| c.status));
                }
                obligation.status = combine(obligation.scopes.iter().map(|s| s.status));
            }
            claim.status = combine(claim.obligations.iter().map(|o| o.status));
        }
        let observations = evidence.finish()?;
        let coverage = AssuranceCoverage::summarize(&claims, &observations);
        Ok(Self {
            revision: self.revision.clone(),
            context: self.context.clone(),
            require_complete: self.require_complete,
            passed: coverage.passes(self.require_complete),
            coverage,
            claims,
            observations,
        })
    }
}

impl Entity {
    /// Safety and security invariants require support even when the plan omits a critical flag.
    #[must_use]
    pub fn is_critical_claim(&self) -> bool {
        self.as_invariant().is_some_and(|invariant| {
            matches!(
                invariant.category,
                InvariantCategory::Safety | InvariantCategory::Security
            )
        })
    }
}

impl Graph {
    /// Evaluate imported results against the reviewed plan, with no file access or test execution.
    /// Callers provide the revision of the actual inputs, independently of the evidence bundles.
    /// The engine separately enforces structural checks, including any applicable waivers.
    ///
    /// # Errors
    /// Reject invalid plans, malformed evidence and current records outside the declared plan.
    pub fn assess(
        &self,
        revision: &str,
        context: &str,
        bundles: Vec<EvidenceBundle>,
        require_complete: bool,
    ) -> Result<AssuranceReport, String> {
        if let Some(error) = self
            .diagnostics
            .iter()
            .find(|d| d.severity == Severity::Error && d.rule.category() == RuleCategory::Spec)
        {
            return Err(format!("cannot assess an invalid graph: {}", error.message));
        }
        if !identifier(revision) || (!context.is_empty() && !identifier(context)) {
            return Err("expected a nonempty assurance revision and a valid context digest".into());
        }
        let mut evidence = EvidenceIndex::new(revision, bundles)?;
        let mut claims = Vec::new();
        for (key, entity) in &self.entities {
            let binding = self.impl_bindings.get(key);
            let plan = binding.map_or(&[][..], |b| b.obligations.as_slice());
            if plan.is_empty()
                && !self.has_verifiers_for(key)
                && !matches!(
                    key.kind,
                    EntityKind::Requirement
                        | EntityKind::Constraint
                        | EntityKind::Invariant
                        | EntityKind::Measure
                        | EntityKind::Operation
                        | EntityKind::Flow
                )
            {
                continue;
            }
            let claim = key.to_string();
            let all_critical = entity.is_critical_claim();
            let mut assumptions = Vec::new();
            let mut challenged_assumptions = Vec::new();
            for edge in self
                .outgoing(key)
                .iter()
                .filter(|e| e.rel == EdgeRel::Assumes)
            {
                assumptions.push(edge.dst.to_string());
                if self
                    .entities
                    .get(&edge.dst)
                    .and_then(Entity::as_assumption)
                    .is_none_or(|a| a.status == AssumptionStatus::Challenged)
                {
                    challenged_assumptions.push(edge.dst.to_string());
                }
            }
            let challenged = !challenged_assumptions.is_empty();
            let obligations = plan
                .iter()
                .map(|item| evidence.assess_obligation(&claim, item, all_critical, challenged))
                .collect::<Result<Vec<_>, _>>()?;
            claims.push(ClaimAssessment {
                claim,
                statement: entity.statement.clone(),
                declared_gaps: binding
                    .into_iter()
                    .flat_map(|bind| &bind.gaps)
                    .map(|gap| gap.reason.clone())
                    .collect(),
                critical: all_critical || obligations.iter().any(|item| item.critical),
                assumptions,
                challenged_assumptions,
                status: combine(obligations.iter().map(|o| o.status)),
                obligations,
            });
        }
        let observations = evidence.finish()?;
        let coverage = AssuranceCoverage::summarize(&claims, &observations);
        Ok(AssuranceReport {
            revision: revision.to_owned(),
            context: context.to_owned(),
            require_complete,
            passed: coverage.passes(require_complete),
            coverage,
            claims,
            observations,
        })
    }
}
