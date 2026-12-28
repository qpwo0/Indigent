import sys
def fannkuch(n):
    perm1 = list(range(n)); count = [0] * n; maxf = 0; chk = 0; r = n; pc = 0
    while True:
        while r != 1:
            count[r - 1] = r; r -= 1
        perm = perm1[:]; flips = 0; k = perm[0]
        while k:
            perm[:k + 1] = perm[k::-1]; flips += 1; k = perm[0]
        maxf = max(maxf, flips); chk += flips if pc % 2 == 0 else -flips
        while True:
            if r == n: return chk, maxf
            p0 = perm1[0]
            for i in range(r): perm1[i] = perm1[i + 1]
            perm1[r] = p0
            count[r] -= 1
            if count[r] > 0: break
            r += 1
        pc += 1
c, m = fannkuch(int(sys.argv[1])); print(c); print("Pfannkuchen(%s) = %d" % (sys.argv[1], m))
