ven sentence : "the quick brown fox jumps over the lazy dog the end"
ven words : sentence.sek(" ")
ven unique [ser] : []
pas w ov words
    zo na unique.kon(w) ka unique.pon(w)
kan "[words.lar] words, [unique.lar] different"
sil longest : ""
sil at : 0
pas i, w ov unique
    zo w.lar > longest.lar
        longest : w
        at : i
kan "longest: [longest.mayu()] (word #[at + 1])"
kan unique.ord()
