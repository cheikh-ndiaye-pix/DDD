package sn.tatapay.app

/**
 * À VÉRIFIER SUR UN VRAI TÉLÉPHONE avant la mise en service :
 *  - expéditeurs SMS : regardez le nom affiché au-dessus d'un vrai SMS Wave / Orange Money ;
 *  - paquets des applis : adb shell pm list packages | grep -i -E "wave|orange"
 * On refuse tout SMS venant d'un simple numéro (anti-faux SMS).
 */
object Senders {
    val SMS = listOf("wave", "orangemoney", "orange money", "om")
    val PACKAGES = setOf("com.wave.personal", "com.orange.myorange.osn")

    fun smsOk(sender: String?): Boolean {
        val s = (sender ?: "").trim().lowercase()
        if (s.isEmpty() || s.all { it.isDigit() || it == '+' }) return false
        return SMS.any { s == it || s.contains(it) && it.length > 2 }
    }
}
