impl.Bind(ref.requirement("order_total")) {
    verified_by = [impl.file("pilot.mjs")]
}

impl.Bind(ref.component("orders").operation("remaining")) {
    code = [impl.symbol("remaining", file = "split.mjs")]
    verified_by = [impl.file("full.mjs")]
    unverified = [impl.Gap {reason = "The plan omits invalid inputs and cancelled orders."}]
}
