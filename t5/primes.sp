ven n : 60
ven composite : pila(n + 1, nai)
ven primes [tal] : []
pas i ov 2 ta n
    zo composite[i] ka vel
    primes.pon(i)
    pas j ov i * i ta n sal i
        composite[j] : ya
kan "[primes.lar] primes up to [n]:"
kan primes.jun(", ")
kan "sum [primes.som()], last five [primes[primes.lar - 5 tai primes.lar]]"
