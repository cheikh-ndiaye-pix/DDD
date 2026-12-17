package sn.tatapay.app

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/** File d'attente des paiements détectés (survit si l'appli est fermée). */
object PayStore {
    private const val PREFS = "tp_pay"
    private const val KEY = "queue"

    private fun lire(ctx: Context): JSONArray =
        try { JSONArray(ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, "[]")) }
        catch (e: Exception) { JSONArray() } // données corrompues : on repart d'une file vide

    @Synchronized
    fun add(ctx: Context, ev: JSONObject) {
        val arr = lire(ctx)
        arr.put(ev)
        val keep = JSONArray()
        for (i in maxOf(0, arr.length() - 50) until arr.length()) keep.put(arr.get(i))
        // commit() (synchrone) : l'événement est bien écrit même si le système tue le processus juste après
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, keep.toString()).commit()
    }

    @Synchronized
    fun drain(ctx: Context): JSONArray {
        val arr = lire(ctx)
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, "[]").commit()
        return arr
    }
}
