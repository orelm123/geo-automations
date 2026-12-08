package expo.modules.deviceactions

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.telephony.SmsManager
import androidx.core.content.ContextCompat
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class SmsPermissionException : CodedException("SEND_SMS permission has not been granted")
class NoTelephonyException : CodedException("This device cannot send SMS")

/**
 * Small Android-only helpers that Expo doesn't ship:
 * - sendSms: sends an SMS directly (no composer), so it works from the background.
 * - getLaunchableApps: lists installed apps for the "Open app" action picker.
 */
class DeviceActionsModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("DeviceActions")

    Function("canSendSms") {
      context.packageManager.hasSystemFeature(PackageManager.FEATURE_TELEPHONY) &&
        ContextCompat.checkSelfPermission(context, Manifest.permission.SEND_SMS) == PackageManager.PERMISSION_GRANTED
    }

    AsyncFunction("sendSms") { phoneNumber: String, message: String ->
      if (!context.packageManager.hasSystemFeature(PackageManager.FEATURE_TELEPHONY)) {
        throw NoTelephonyException()
      }
      if (ContextCompat.checkSelfPermission(context, Manifest.permission.SEND_SMS) != PackageManager.PERMISSION_GRANTED) {
        throw SmsPermissionException()
      }
      val sms: SmsManager = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        context.getSystemService(SmsManager::class.java)
      } else {
        @Suppress("DEPRECATION")
        SmsManager.getDefault()
      }
      val parts = sms.divideMessage(message)
      if (parts.size > 1) {
        sms.sendMultipartTextMessage(phoneNumber, null, parts, null, null)
      } else {
        sms.sendTextMessage(phoneNumber, null, message, null, null)
      }
      true
    }

    AsyncFunction("getLaunchableApps") {
      val pm = context.packageManager
      val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
      pm.queryIntentActivities(intent, 0)
        .map { info ->
          mapOf(
            "label" to info.loadLabel(pm).toString(),
            "packageName" to info.activityInfo.packageName
          )
        }
        .distinctBy { it["packageName"] }
        .filter { it["packageName"] != context.packageName }
        .sortedBy { (it["label"] ?: "").lowercase() }
    }
  }
}
