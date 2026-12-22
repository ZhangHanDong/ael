//! A local collection is an observation about a past run. The HTTP reader never
//! executes tools or grants approval for the current checkout.
use super::AssuranceReport;
use super::diff::{EvidenceDiff, EvidencePoint};
use serde::{Deserialize, Serialize};

#[derive(Debug, Default, Serialize, Deserialize, PartialEq, Eq, Clone, Copy)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub enum DeliveryAttempt {
    #[default]
    None,
    Collecting,
    Failed,
    Completed,
    Unavailable,
}

#[derive(Debug, Default, Serialize, Deserialize, PartialEq, Eq, Clone, Copy)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub enum InputMatch {
    #[default]
    Unknown,
    Blocked,
    Changed,
    /// Indexed sources and declared files match. The checkout's executable
    /// toolchain has *not* been probed by the read-only server.
    Matching,
}

#[derive(Debug, Serialize, Deserialize, PartialEq, Eq, Clone)]
#[serde(deny_unknown_fields)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct SavedDelivery {
    pub generation: u64,
    pub origin: EvidencePoint,
    pub report: AssuranceReport,
    pub comparison: Option<EvidenceDiff>,
}

/// Only the most recent *completed* run has a report. A newer attempt, even
/// one that failed before recording evidence, must remain separately visible.
#[derive(Debug, Serialize, Deserialize, PartialEq, Eq, Clone)]
#[serde(deny_unknown_fields)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct DeliverySnapshot {
    #[cfg_attr(feature = "schema", schemars(range(min = 1, max = 1)))]
    pub version: u32,
    pub generation: u64,
    pub attempt: DeliveryAttempt,
    pub inputs: InputMatch,
    pub current_workspace: Option<String>,
    pub latest: Option<SavedDelivery>,
}

impl Default for DeliverySnapshot {
    fn default() -> Self {
        Self {
            version: 1,
            generation: 0,
            attempt: DeliveryAttempt::None,
            inputs: InputMatch::Unknown,
            current_workspace: None,
            latest: None,
        }
    }
}
