package com.example.appname.shots

import android.content.ContentProvider
import android.content.ContentValues
import android.database.Cursor
import android.net.Uri
import com.example.appname.data.NetworkSeam
import java.io.File

/** A provider is created before Application.onCreate, so the stand-in is in place before the app makes its first client. */
class ShotsSeam : ContentProvider() {
    override fun onCreate(): Boolean {
        NetworkSeam.standIn = ShotsServer()
        // Every launch starts as a new install would, so one screen's invented data never shows on the next.
        context?.let { c ->
            listOf("Plays", "Scripts", "Sounds").forEach { File(c.filesDir, it).deleteRecursively() }
            c.filesDir.listFiles { f -> f.name.startsWith("user.sqlite") }?.forEach { it.delete() }
            File(c.noBackupFilesDir, "account.bin").delete()
        }
        return true
    }

    override fun query(uri: Uri, projection: Array<out String>?, selection: String?, args: Array<out String>?, order: String?): Cursor? = null
    override fun getType(uri: Uri): String? = null
    override fun insert(uri: Uri, values: ContentValues?): Uri? = null
    override fun delete(uri: Uri, selection: String?, args: Array<out String>?) = 0
    override fun update(uri: Uri, values: ContentValues?, selection: String?, args: Array<out String>?) = 0
}
