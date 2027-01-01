package com.example.appname.shots

import android.content.ContentProvider
import android.content.ContentValues
import android.database.Cursor
import android.net.Uri
import com.example.appname.data.NetworkSeam

/** A provider is created before Application.onCreate, so the stand-in is in place before the app makes its first client. */
class ShotsSeam : ContentProvider() {
    override fun onCreate(): Boolean {
        NetworkSeam.standIn = ShotsServer()
        return true
    }

    override fun query(uri: Uri, projection: Array<out String>?, selection: String?, args: Array<out String>?, order: String?): Cursor? = null
    override fun getType(uri: Uri): String? = null
    override fun insert(uri: Uri, values: ContentValues?): Uri? = null
    override fun delete(uri: Uri, selection: String?, args: Array<out String>?) = 0
    override fun update(uri: Uri, values: ContentValues?, selection: String?, args: Array<out String>?) = 0
}
