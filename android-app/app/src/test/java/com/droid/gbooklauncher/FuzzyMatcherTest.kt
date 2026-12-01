package com.droid.gbooklauncher

import com.droid.gbooklauncher.search.FuzzyMatcher
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class FuzzyMatcherTest {

    @Test
    fun ranksExactPrefixWordAndSubsequenceMatchesInOrder() {
        val exact = FuzzyMatcher.score("chrome", "Chrome")!!
        val prefix = FuzzyMatcher.score("chr", "Chrome")!!
        val word = FuzzyMatcher.score("notes", "Quick Notes")!!
        val subseq = FuzzyMatcher.score("qnt", "Quick Notes")!!

        assertTrue(exact > prefix)
        assertTrue(prefix > word)
        assertTrue(word > subseq)
    }

    @Test
    fun matchesAcronymsAndRejectsNonMatches() {
        assertNotNull(FuzzyMatcher.score("gh", "GitHub"))
        assertNotNull(FuzzyMatcher.score("gbs", "Googlebook Settings"))
        assertNull(FuzzyMatcher.score("xyz", "Chrome"))
    }
}
