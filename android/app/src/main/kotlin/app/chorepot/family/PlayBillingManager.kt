package app.chorepot.family

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.webkit.WebView
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingFlowParams
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.PendingPurchasesParams
import com.android.billingclient.api.ProductDetails
import com.android.billingclient.api.Purchase
import com.android.billingclient.api.PurchasesUpdatedListener
import com.android.billingclient.api.QueryProductDetailsParams
import com.android.billingclient.api.QueryPurchasesParams
import org.json.JSONArray
import org.json.JSONObject

object PlayBillingCatalog {
    const val SUBSCRIPTION_PRODUCT_ID = "chorepot_family"

    val ALL_BASE_PLAN_IDS: List<String> = listOf(
        "child-1-monthly",
        "child-1-yearly",
        "child-2-monthly",
        "child-2-yearly",
        "child-3-monthly",
        "child-3-yearly",
        "child-4-monthly",
        "child-4-yearly",
        "child-5plus-monthly",
        "child-5plus-yearly",
    )

    fun isValidBasePlanId(basePlanId: String): Boolean = basePlanId in ALL_BASE_PLAN_IDS

    private val basePlanRegex = Regex("^child-(1|2|3|4|5plus)-(monthly|yearly)$")

    fun parseTierAndPeriod(basePlanId: String?): Pair<Int, String>? {
        if (basePlanId.isNullOrBlank()) return null
        val match = basePlanRegex.matchEntire(basePlanId.trim()) ?: return null
        val tier = if (match.groupValues[1] == "5plus") 5 else match.groupValues[1].toInt()
        val period = match.groupValues[2]
        return tier to period
    }

    /**
     * Picks the Google Play Billing v7 ReplacementMode guaranteed not to throw DEVELOPER_ERROR:
     * - CHARGE_PRORATED_PRICE is only valid for same-billing-period upgrades.
     * - WITH_TIME_PRORATION supports upgrades, downgrades, AND Monthly <-> Yearly switches cleanly.
     */
    fun replacementModeFor(oldBasePlanId: String?, newBasePlanId: String?): Int {
        val oldPlan = parseTierAndPeriod(oldBasePlanId)
        val newPlan = parseTierAndPeriod(newBasePlanId)
        if (oldPlan != null && newPlan != null && oldPlan.second == newPlan.second && newPlan.first > oldPlan.first) {
            return BillingFlowParams.SubscriptionUpdateParams.ReplacementMode.CHARGE_PRORATED_PRICE
        }
        return BillingFlowParams.SubscriptionUpdateParams.ReplacementMode.WITH_TIME_PRORATION
    }

    fun buildManageSubscriptionsUri(productId: String = SUBSCRIPTION_PRODUCT_ID): String =
        "https://play.google.com/store/account/subscriptions?sku=$productId&package=app.chorepot.family"
}

class PlayBillingManager(
    private val activity: Activity,
    private val webViewProvider: () -> WebView?,
) : PurchasesUpdatedListener {

    private var billingClient: BillingClient? = null
    private var activePurchaseCallbackId: String? = null
    private var activePurchaseBasePlanId: String? = null
    private var cachedProductDetails: ProductDetails? = null

    private fun ensureConnected(onReady: (BillingClient) -> Unit, onFailure: (String) -> Unit) {
        val current = billingClient
        if (current != null && current.isReady) {
            onReady(current)
            return
        }

        val client = current ?: BillingClient.newBuilder(activity)
            .setListener(this)
            .enablePendingPurchases(
                PendingPurchasesParams.newBuilder()
                    .enableOneTimeProducts()
                    .enablePrepaidPlans()
                    .build(),
            )
            .build()
            .also { billingClient = it }

        client.startConnection(object : BillingClientStateListener {
            override fun onBillingSetupFinished(result: BillingResult) {
                if (result.responseCode == BillingClient.BillingResponseCode.OK) {
                    onReady(client)
                } else {
                    onFailure(result.debugMessage.ifBlank { "Google Play Billing is unavailable on this device." })
                }
            }

            override fun onBillingServiceDisconnected() {
                // Reconnect lazily on the next billing action.
            }
        })
    }

    fun queryPlans(callbackId: String) {
        ensureConnected(
            onReady = { client ->
                val product = QueryProductDetailsParams.Product.newBuilder()
                    .setProductId(PlayBillingCatalog.SUBSCRIPTION_PRODUCT_ID)
                    .setProductType(BillingClient.ProductType.SUBS)
                    .build()
                val params = QueryProductDetailsParams.newBuilder()
                    .setProductList(listOf(product))
                    .build()

                client.queryProductDetailsAsync(params) { result, productList ->
                    if (result.responseCode != BillingClient.BillingResponseCode.OK) {
                        sendEvent(
                            JSONObject()
                                .put("callbackId", callbackId)
                                .put("ok", false)
                                .put("error", result.debugMessage.ifBlank { "Could not load Google Play plans." }),
                        )
                        return@queryProductDetailsAsync
                    }

                    val details = productList.firstOrNull { it.productId == PlayBillingCatalog.SUBSCRIPTION_PRODUCT_ID }
                    cachedProductDetails = details
                    val plansJson = JSONArray()
                    val seenBasePlans = HashSet<String>()

                    details?.subscriptionOfferDetails?.forEach { offer ->
                        val basePlanId = offer.basePlanId
                        if (basePlanId.isBlank() || !seenBasePlans.add(basePlanId)) return@forEach
                        val phase = offer.pricingPhases.pricingPhaseList.lastOrNull() ?: return@forEach
                        plansJson.put(
                            JSONObject()
                                .put("basePlanId", basePlanId)
                                .put("productId", details.productId)
                                .put("formattedPrice", phase.formattedPrice)
                                .put("priceAmountMicros", phase.priceAmountMicros)
                                .put("priceCurrencyCode", phase.priceCurrencyCode)
                                .put("billingPeriod", phase.billingPeriod),
                        )
                    }

                    sendEvent(
                        JSONObject()
                            .put("callbackId", callbackId)
                            .put("ok", true)
                            .put("plans", plansJson),
                    )
                }
            },
            onFailure = { msg ->
                sendEvent(JSONObject().put("callbackId", callbackId).put("ok", false).put("error", msg))
            },
        )
    }

    fun launchPurchase(
        callbackId: String,
        productId: String,
        basePlanId: String,
        householdId: String,
        existingPurchaseToken: String,
        oldBasePlanId: String = "",
    ) {
        val resolvedProductId = productId.ifBlank { PlayBillingCatalog.SUBSCRIPTION_PRODUCT_ID }
        ensureConnected(
            onReady = { client ->
                val launchWithDetails: (ProductDetails) -> Unit = { details ->
                    val offers = details.subscriptionOfferDetails.orEmpty()
                    val matchingOffer = offers.firstOrNull { it.basePlanId == basePlanId && it.offerId == null }
                        ?: offers.firstOrNull { it.basePlanId == basePlanId }

                    if (matchingOffer == null) {
                        sendEvent(
                            JSONObject()
                                .put("callbackId", callbackId)
                                .put("ok", false)
                                .put("error", "Subscription plan '$basePlanId' is not yet active in Google Play Console."),
                        )
                    } else {
                        val productParams = BillingFlowParams.ProductDetailsParams.newBuilder()
                            .setProductDetails(details)
                            .setOfferToken(matchingOffer.offerToken)
                            .build()

                        val flowBuilder = BillingFlowParams.newBuilder()
                            .setProductDetailsParamsList(listOf(productParams))

                        if (householdId.isNotBlank()) {
                            flowBuilder.setObfuscatedAccountId(householdId)
                        }

                        if (existingPurchaseToken.isNotBlank()) {
                            val mode = PlayBillingCatalog.replacementModeFor(oldBasePlanId, basePlanId)
                            val updateParams = BillingFlowParams.SubscriptionUpdateParams.newBuilder()
                                .setOldPurchaseToken(existingPurchaseToken)
                                .setSubscriptionReplacementMode(mode)
                                .build()
                            flowBuilder.setSubscriptionUpdateParams(updateParams)
                        }

                        activePurchaseCallbackId = callbackId
                        activePurchaseBasePlanId = basePlanId

                        activity.runOnUiThread {
                            val launchResult = client.launchBillingFlow(activity, flowBuilder.build())
                            if (launchResult.responseCode != BillingClient.BillingResponseCode.OK) {
                                activePurchaseCallbackId = null
                                activePurchaseBasePlanId = null
                                sendEvent(
                                    JSONObject()
                                        .put("callbackId", callbackId)
                                        .put("ok", false)
                                        .put(
                                            "error",
                                            launchResult.debugMessage.ifBlank { "Could not open Google Play checkout." },
                                        ),
                                )
                            }
                        }
                    }
                }

                val cached = cachedProductDetails
                if (cached != null && cached.productId == resolvedProductId) {
                    launchWithDetails(cached)
                    return@ensureConnected
                }

                val product = QueryProductDetailsParams.Product.newBuilder()
                    .setProductId(resolvedProductId)
                    .setProductType(BillingClient.ProductType.SUBS)
                    .build()
                val queryParams = QueryProductDetailsParams.newBuilder()
                    .setProductList(listOf(product))
                    .build()

                client.queryProductDetailsAsync(queryParams) { result, list ->
                    val details = list.firstOrNull { it.productId == resolvedProductId }
                    if (result.responseCode != BillingClient.BillingResponseCode.OK || details == null) {
                        sendEvent(
                            JSONObject()
                                .put("callbackId", callbackId)
                                .put("ok", false)
                                .put(
                                    "error",
                                    result.debugMessage.ifBlank { "Subscription plans could not be loaded from Google Play." },
                                ),
                        )
                        return@queryProductDetailsAsync
                    }
                    cachedProductDetails = details
                    launchWithDetails(details)
                }
            },
            onFailure = { msg ->
                sendEvent(JSONObject().put("callbackId", callbackId).put("ok", false).put("error", msg))
            },
        )
    }

    fun restorePurchases(callbackId: String) {
        ensureConnected(
            onReady = { client ->
                val params = QueryPurchasesParams.newBuilder()
                    .setProductType(BillingClient.ProductType.SUBS)
                    .build()
                client.queryPurchasesAsync(params) { result, purchases ->
                    if (result.responseCode != BillingClient.BillingResponseCode.OK) {
                        sendEvent(
                            JSONObject()
                                .put("callbackId", callbackId)
                                .put("ok", false)
                                .put("error", result.debugMessage.ifBlank { "Could not query Google Play purchases." }),
                        )
                        return@queryPurchasesAsync
                    }
                    val arr = JSONArray()
                    purchases.filter { it.purchaseState == Purchase.PurchaseState.PURCHASED }.forEach { p ->
                        arr.put(
                            JSONObject()
                                .put("purchaseToken", p.purchaseToken)
                                .put("productId", p.products.firstOrNull().orEmpty())
                                .put("orderId", p.orderId.orEmpty()),
                        )
                    }
                    sendEvent(
                        JSONObject()
                            .put("callbackId", callbackId)
                            .put("ok", true)
                            .put("purchases", arr),
                    )
                }
            },
            onFailure = { msg ->
                sendEvent(JSONObject().put("callbackId", callbackId).put("ok", false).put("error", msg))
            },
        )
    }

    fun openManageSubscriptions(productId: String) {
        val url = PlayBillingCatalog.buildManageSubscriptionsUri(
            productId.ifBlank { PlayBillingCatalog.SUBSCRIPTION_PRODUCT_ID },
        )
        activity.runOnUiThread {
            runCatching {
                activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
            }
        }
    }

    fun refreshPurchasesQuietly() {
        val current = billingClient
        if (current == null || !current.isReady) return
        val params = QueryPurchasesParams.newBuilder()
            .setProductType(BillingClient.ProductType.SUBS)
            .build()
        current.queryPurchasesAsync(params) { result, purchases ->
            if (result.responseCode == BillingClient.BillingResponseCode.OK &&
                purchases.any { it.purchaseState == Purchase.PurchaseState.PURCHASED && !it.isAcknowledged }
            ) {
                sendEvent(
                    JSONObject()
                        .put("callbackId", "")
                        .put("event", "purchases_updated")
                        .put("ok", true),
                )
            }
        }
    }

    override fun onPurchasesUpdated(result: BillingResult, purchases: MutableList<Purchase>?) {
        val callbackId = activePurchaseCallbackId
        val basePlanId = activePurchaseBasePlanId.orEmpty()
        activePurchaseCallbackId = null
        activePurchaseBasePlanId = null

        if (callbackId == null) {
            if (result.responseCode == BillingClient.BillingResponseCode.OK &&
                purchases?.any { it.purchaseState == Purchase.PurchaseState.PURCHASED } == true
            ) {
                sendEvent(
                    JSONObject()
                        .put("callbackId", "")
                        .put("event", "purchases_updated")
                        .put("ok", true),
                )
            }
            return
        }

        when (result.responseCode) {
            BillingClient.BillingResponseCode.OK -> {
                val purchased = purchases?.firstOrNull { it.purchaseState == Purchase.PurchaseState.PURCHASED }
                if (purchased != null) {
                    sendEvent(
                        JSONObject()
                            .put("callbackId", callbackId)
                            .put("ok", true)
                            .put("purchaseToken", purchased.purchaseToken)
                            .put("productId", purchased.products.firstOrNull().orEmpty())
                            .put("basePlanId", basePlanId)
                            .put("orderId", purchased.orderId.orEmpty()),
                    )
                    return
                }
                val pendingPurchase = purchases?.firstOrNull { it.purchaseState == Purchase.PurchaseState.PENDING }
                if (pendingPurchase != null) {
                    sendEvent(
                        JSONObject()
                            .put("callbackId", callbackId)
                            .put("ok", false)
                            .put("pending", true)
                            .put(
                                "error",
                                "Your Google Play purchase is pending approval (e.g. Ask to Buy). Your plan will activate automatically once approved.",
                            ),
                    )
                    return
                }
                sendEvent(
                    JSONObject()
                        .put("callbackId", callbackId)
                        .put("ok", false)
                        .put("error", "No completed purchase was returned by Google Play."),
                )
            }
            BillingClient.BillingResponseCode.USER_CANCELED -> {
                sendEvent(
                    JSONObject()
                        .put("callbackId", callbackId)
                        .put("ok", false)
                        .put("cancelled", true),
                )
            }
            else -> {
                sendEvent(
                    JSONObject()
                        .put("callbackId", callbackId)
                        .put("ok", false)
                        .put("error", result.debugMessage.ifBlank { "Google Play purchase did not complete." }),
                )
            }
        }
    }

    fun destroy() {
        runCatching { billingClient?.endConnection() }
        billingClient = null
        cachedProductDetails = null
        activePurchaseCallbackId = null
    }

    private fun sendEvent(payload: JSONObject) {
        val quotedJson = JSONObject.quote(payload.toString())
        activity.runOnUiThread {
            webViewProvider()?.evaluateJavascript(
                "window.__chorepotBillingEvent && window.__chorepotBillingEvent($quotedJson);",
                null,
            )
        }
    }
}
