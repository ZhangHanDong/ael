import ael
import ael.impl
import ael.ref

ael.Requirement("order_total") {
    title = "One purchase order"
    statement = "The approved quantity includes units in the pilot."
}

ael.Component("orders") {
    title = "Orders"
    statement = "Computes the next batch from the approved total."
    satisfies = [ref.requirement("order_total")]
}
impl.Bind(ref.component("orders")) {
    owns = [impl.glob("*.mjs")]
}

ael.Operation(ref.component("orders"), "remaining") {
    title = "Remaining quantity"
    statement = "Return the number of units still to order."
    pre = ["Both inputs are safe integers and 0 <= pilot <= total."]
    post = ["pilot + result == total"]
}

ael.Decision("single_total") {
    title = "Keep the approved total"
    statement = "Derive the second batch from the original order."
    rationale = "An independent second total can count the pilot twice."
    motivated_by = [ref.requirement("order_total")]
    governs = [ref.component("orders")]
}

impl.Bind(ref.requirement("order_total")) {
    obligations = [impl.Obligation("include_pilot") {
        property = "Four of 64 are already ordered. The next order is 60."
        critical = True
        scopes = ["four_of_64"]
        requires = [impl.Verify {
            verifier = impl.file("pilot.mjs", purpose = "Check both quantity and sum.")
            method = "node_test"
            argument = "Read the next order and add the pilot back exactly once."
        }]
    }]
}

impl.Bind(ref.component("orders").operation("remaining")) {
    code = [impl.symbol("remaining", file = "split.mjs")]
    obligations = [impl.Obligation("stop_at_zero") {
        property = "The next order is zero when all 64 units are already ordered."
        critical = True
        scopes = ["all_64"]
        requires = [impl.Verify {
            verifier = impl.file("full.mjs", purpose = "Check an exhausted order.")
            method = "node_test"
            argument = "A fully allocated order must return zero."
        }]
    }]
    unverified = [impl.Gap {reason = "The plan omits invalid inputs and cancelled orders."}]
}
