package sn.tatapay.app

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.provider.Settings
import androidx.core.app.ActivityCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import org.json.JSONObject

@CapacitorPlugin(name = "PaymentListener")
class PaymentListenerPlugin : Plugin() {

    companion object {
        @Volatile var instance: PaymentListenerPlugin? = null

        /** Appelé par le récepteur SMS et l'écouteur de notifications. */
        fun push(ctx: Context, ev: JSONObject) {
            PayStore.add(ctx, ev)
            instance?.notifyListeners("payment", JSObject()) // simple « ping » : la page appelle drain()
        }
    }

    override fun load() { instance = this }

    @PluginMethod
    fun drain(call: PluginCall) {
        val out = JSObject()
        out.put("events", JSArray(PayStore.drain(context).toString()))
        call.resolve(out)
    }

    @PluginMethod
    fun status(call: PluginCall) {
        val out = JSObject()
        out.put("sms", ContextCompat.checkSelfPermission(context, Manifest.permission.RECEIVE_SMS) == PackageManager.PERMISSION_GRANTED)
        out.put("notif", NotificationManagerCompat.getEnabledListenerPackages(context).contains(context.packageName))
        call.resolve(out)
    }

    // « override » obligatoire : Plugin de Capacitor définit déjà requestPermissions(PluginCall)
    @PluginMethod
    override fun requestPermissions(call: PluginCall) {
        ActivityCompat.requestPermissions(activity, arrayOf(Manifest.permission.RECEIVE_SMS), 77)
        call.resolve()
    }

    @PluginMethod
    fun openNotificationAccess(call: PluginCall) {
        val i = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(i)
        call.resolve()
    }
}
