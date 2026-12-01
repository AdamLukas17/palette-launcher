package com.droid.gbooklauncher.search

import java.util.Locale

/**
 * Lightweight, deterministic fuzzy matcher optimized for command-palette
 * ranking of app names, package identifiers, file names, and system commands.
 */
object FuzzyMatcher {

    /**
     * Returns a positive match score (higher is better) if [query] fuzzy-matches [candidate],
     * or `null` if it does not match.
     */
    fun score(query: String, candidate: String): Int? {
        val q = query.trim().lowercase(Locale.US)
        val c = candidate.trim().lowercase(Locale.US)
        if (q.isEmpty()) return 100
        if (c.isEmpty()) return null

        if (c == q) return 1000
        if (c.startsWith(q)) return 850 - (c.length - q.length).coerceAtMost(150)

        // Check word-boundary substring match (e.g., "notes" in "Quick Notes")
        val idx = c.indexOf(q)
        if (idx >= 0) {
            val isWordStart = idx == 0 || !c[idx - 1].isLetterOrDigit()
            val base = if (isWordStart) 700 else 520
            return base - idx.coerceAtMost(100)
        }

        // Acronym / ordered subsequence match
        var qi = 0
        var consecutive = 0
        var totalScore = 150
        var lastMatchIdx = -2

        for (ci in c.indices) {
            if (qi >= q.length) break
            if (c[ci] == q[qi]) {
                val isWordBoundary = ci == 0 || !c[ci - 1].isLetterOrDigit()
                if (isWordBoundary) {
                    totalScore += 35
                }
                if (ci == lastMatchIdx + 1) {
                    consecutive++
                    totalScore += 20 * consecutive
                } else {
                    consecutive = 0
                    totalScore += 8
                }
                lastMatchIdx = ci
                qi++
            }
        }

        if (qi < q.length) return null

        // Penalize long spread slightly so tighter matches rank above noisy ones
        val lengthPenalty = (c.length - q.length).coerceAtMost(120)
        return (totalScore - lengthPenalty).coerceAtLeast(50)
    }
}
