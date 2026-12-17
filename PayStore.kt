package sn.tatapay.app

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/** File d'attente des paiements détectés (survit si l'appli est fermée). */
object PayStore {
    private const val PREFS = "tp_pay"
    private const val KEY = "queue"

    @Synchronized
    fun add(ctx: Context, ev: JSONObject) {
        val p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val arr = JSONArray(p.getString(KEY, "[]"))
        arr.put(ev)
        val keep = JSONArray()
        for (i in maxOf(0, arr.length() - 50) until arr.length()) keep.put(arr.get(i))
        p.edit().putString(KEY, keep.toString()).apply()
    }

    @Synchronized
    fun drain(ctx: Context): JSONArray {
        val p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val arr = JSONArray(p.getString(KEY, "[]"))
        p.edit().putString(KEY, "[]").apply()
        return arr
    }
}
