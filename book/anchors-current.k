impl.Bind(ref.requirement("order_total")) {
    verifiers = [impl.file("pilot.mjs")]
}

impl.Bind(ref.component("orders").operation("remaining")) {
    code = [impl.symbol("remaining", file = "split.mjs")]
    verifiers = [impl.file("full.mjs")]
    gaps = [impl.Gap {reason = "The plan omits invalid inputs and cancelled orders."}]
}
