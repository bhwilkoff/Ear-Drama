package com.example.appname.ui

import android.animation.ValueAnimator
import org.junit.After
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** Reduce Motion (RADIOS-DESIGN §5.5): animator duration scale 0 makes the radio's lamp and swap cut. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class RadioMotionTest {
    @After fun restore() = scale(1f)

    // setDurationScale is a hidden API: the system's animator scale setting, as Developer options sets it.
    private fun scale(v: Float) { ValueAnimator::class.java.getMethod("setDurationScale", Float::class.javaPrimitiveType).invoke(null, v) }

    @Test fun animatorScaleZeroCuts() {
        scale(0f)
        assertTrue(RadioMotion.reduce())
    }

    @Test fun animatorScaleOneAnimates() {
        scale(1f)
        assertFalse(RadioMotion.reduce())
    }
}
