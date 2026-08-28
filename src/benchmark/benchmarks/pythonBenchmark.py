import time
import random

def run_benchmarks():
    print("BENCHMARK_START")
    
    # 1. ALU / Arithmetic loop
    t1 = time.perf_counter()
    x = 0x12345678
    for i in range(5000000):
        x = (x ^ (x << 3) ^ (x >> 2) + i) & 0xFFFFFFFF
    t2 = time.perf_counter()
    print(f"RESULT:alu_bitwise:{(t2 - t1) * 1000:.3f}")

    # 2. Modulo Arithmetic
    t1 = time.perf_counter()
    sum_val = 0
    MOD = 1000000007
    cur = 7
    for _ in range(3000000):
        cur = (cur * 48271) % MOD
        sum_val = (sum_val + cur) % MOD
    t2 = time.perf_counter()
    print(f"RESULT:modulo_64bit:{(t2 - t1) * 1000:.3f}")

    # 3. List Allocation and Random Access
    t1 = time.perf_counter()
    N = 1000000
    p = list(range(N))
    random.seed(42)
    random.shuffle(p)
    idx = 0
    for _ in range(2000000):
        idx = p[idx % N]
    t2 = time.perf_counter()
    print(f"RESULT:random_memory:{(t2 - t1) * 1000:.3f}")

    # 4. Sequential Iteration
    t1 = time.perf_counter()
    a = [1] * 5000000
    s = sum(a)
    t2 = time.perf_counter()
    print(f"RESULT:sequential_memory:{(t2 - t1) * 1000:.3f}")

    # 5. Sorting
    t1 = time.perf_counter()
    nums = [random.random() for _ in range(500000)]
    nums.sort()
    t2 = time.perf_counter()
    print(f"RESULT:std_sort:{(t2 - t1) * 1000:.3f}")

    # 6. Recursion
    t1 = time.perf_counter()
    def dfs(depth, val):
        if depth <= 0:
            return val
        return dfs(depth - 1, val ^ 1) + dfs(depth - 2, val ^ 2)
    res = dfs(22, 1)
    t2 = time.perf_counter()
    print(f"RESULT:recursion_stack:{(t2 - t1) * 1000:.3f}")

    print("BENCHMARK_END")

if __name__ == "__main__":
    run_benchmarks()
