package app.chorepot.family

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
}
