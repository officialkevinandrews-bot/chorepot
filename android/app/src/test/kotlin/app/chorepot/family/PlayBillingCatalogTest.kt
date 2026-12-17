package app.chorepot.family

import com.android.billingclient.api.BillingFlowParams
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class PlayBillingCatalogTest {
    @Test
    fun definesTenBasePlansMatchingOneThroughFivePlusChildren() {
        assertEquals(10, PlayBillingCatalog.ALL_BASE_PLAN_IDS.size)
        assertTrue(PlayBillingCatalog.isValidBasePlanId("child-1-monthly"))
        assertTrue(PlayBillingCatalog.isValidBasePlanId("child-1-yearly"))
        assertTrue(PlayBillingCatalog.isValidBasePlanId("child-5plus-monthly"))
        assertTrue(PlayBillingCatalog.isValidBasePlanId("child-5plus-yearly"))
        assertFalse(PlayBillingCatalog.isValidBasePlanId("child-6-monthly"))
    }

    @Test
    fun buildsGooglePlayManageSubscriptionsUri() {
        assertEquals(
            "https://play.google.com/store/account/subscriptions?sku=chorepot_family&package=app.chorepot.family",
            PlayBillingCatalog.buildManageSubscriptionsUri(),
        )
        assertEquals(
            NavigationTarget.EXTERNAL_APP,
            ChorepotUrls.classifyNavigation(PlayBillingCatalog.buildManageSubscriptionsUri()),
        )
    }

    @Test
    fun picksLegalReplacementModeForUpgradesDowngradesAndIntervalSwitches() {
        // Same interval upgrades use CHARGE_PRORATED_PRICE
        assertEquals(
            BillingFlowParams.SubscriptionUpdateParams.ReplacementMode.CHARGE_PRORATED_PRICE,
            PlayBillingCatalog.replacementModeFor("child-1-monthly", "child-3-monthly"),
        )
        assertEquals(
            BillingFlowParams.SubscriptionUpdateParams.ReplacementMode.CHARGE_PRORATED_PRICE,
            PlayBillingCatalog.replacementModeFor("child-2-yearly", "child-5plus-yearly"),
        )

        // Monthly <-> Yearly switches and downgrades use WITH_TIME_PRORATION (never DEVELOPER_ERROR)
        assertEquals(
            BillingFlowParams.SubscriptionUpdateParams.ReplacementMode.WITH_TIME_PRORATION,
            PlayBillingCatalog.replacementModeFor("child-2-monthly", "child-2-yearly"),
        )
        assertEquals(
            BillingFlowParams.SubscriptionUpdateParams.ReplacementMode.WITH_TIME_PRORATION,
            PlayBillingCatalog.replacementModeFor("child-2-yearly", "child-2-monthly"),
        )
        assertEquals(
            BillingFlowParams.SubscriptionUpdateParams.ReplacementMode.WITH_TIME_PRORATION,
            PlayBillingCatalog.replacementModeFor("child-4-monthly", "child-2-monthly"),
        )
        assertEquals(
            BillingFlowParams.SubscriptionUpdateParams.ReplacementMode.WITH_TIME_PRORATION,
            PlayBillingCatalog.replacementModeFor(null, "child-2-yearly"),
        )
    }
}
