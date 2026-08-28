#include <iostream>
#include <vector>
#include <chrono>
#include <algorithm>
#include <random>
#include <numeric>
#include <cstdint>
#include <string>

using namespace std;
using namespace std::chrono;

template <typename T>
inline void doNotOptimize(T& value) {
#if defined(__GNUC__) || defined(__clang__)
    asm volatile("" : "+r,m"(value) : : "memory");
#else
    volatile T* p = &value;
    *p = *p;
#endif
}

int main(int argc, char* argv[]) {
    ios_base::sync_with_stdio(false);
    cin.tie(NULL);

    cout << "BENCHMARK_START" << endl;

    // 1. ALU & Bitwise (10^8 ops)
    {
        auto t1 = high_resolution_clock::now();
        uint64_t x = 0x123456789ABCDEF0ULL;
        for (int i = 0; i < 100000000; ++i) {
            x ^= (x << 13);
            x ^= (x >> 7);
            x ^= (x << 17);
            x += i;
        }
        doNotOptimize(x);
        auto t2 = high_resolution_clock::now();
        double ms = duration_cast<nanoseconds>(t2 - t1).count() / 1000000.0;
        cout << "RESULT:alu_bitwise:" << ms << endl;
    }

    // 2. 64-bit Modulo Arithmetic (2x10^7 ops)
    {
        auto t1 = high_resolution_clock::now();
        uint64_t sum = 0;
        uint64_t MOD = 1000000007;
        uint64_t cur = 7;
        for (int i = 1; i <= 20000000; ++i) {
            cur = (cur * 48271) % MOD;
            sum = (sum + cur) % MOD;
        }
        doNotOptimize(sum);
        auto t2 = high_resolution_clock::now();
        double ms = duration_cast<nanoseconds>(t2 - t1).count() / 1000000.0;
        cout << "RESULT:modulo_64bit:" << ms << endl;
    }

    // 3. Random Memory Latency (Pointer Chasing in 32MB)
    {
        const size_t N = 8 * 1024 * 1024; // 8M ints = 32 MB
        vector<int> p(N);
        mt19937 rng(1337);
        for (size_t i = 0; i < N; ++i) p[i] = (int)i;
        for (size_t i = N - 1; i > 0; --i) {
            size_t j = rng() % (i + 1);
            swap(p[i], p[j]);
        }
        
        auto t1 = high_resolution_clock::now();
        int idx = 0;
        for (int i = 0; i < 10000000; ++i) {
            idx = p[idx];
        }
        doNotOptimize(idx);
        auto t2 = high_resolution_clock::now();
        double ms = duration_cast<nanoseconds>(t2 - t1).count() / 1000000.0;
        cout << "RESULT:random_memory:" << ms << endl;
    }

    // 4. Sequential Memory Bandwidth (50M ints = 200MB)
    {
        const size_t N = 50000000;
        vector<int> a(N, 1);
        auto t1 = high_resolution_clock::now();
        uint64_t sum = 0;
        for (size_t i = 0; i < N; ++i) {
            sum += a[i];
        }
        doNotOptimize(sum);
        auto t2 = high_resolution_clock::now();
        double ms = duration_cast<nanoseconds>(t2 - t1).count() / 1000000.0;
        cout << "RESULT:sequential_memory:" << ms << endl;
    }

    // 5. std::sort (2x10^6 random 64-bit integers)
    {
        const size_t N = 2000000;
        vector<uint64_t> a(N);
        mt19937_64 rng(42);
        for (size_t i = 0; i < N; ++i) a[i] = rng();
        
        auto t1 = high_resolution_clock::now();
        sort(a.begin(), a.end());
        doNotOptimize(a[0]);
        auto t2 = high_resolution_clock::now();
        double ms = duration_cast<nanoseconds>(t2 - t1).count() / 1000000.0;
        cout << "RESULT:std_sort:" << ms << endl;
    }

    // 6. Recursion & Call Stack
    {
        auto t1 = high_resolution_clock::now();
        auto dfs = [](auto self, int depth, int val) -> int {
            if (depth <= 0) return val;
            return self(self, depth - 1, val ^ 1) + self(self, depth - 2, val ^ 2);
        };
        int res = dfs(dfs, 30, 1);
        doNotOptimize(res);
        auto t2 = high_resolution_clock::now();
        double ms = duration_cast<nanoseconds>(t2 - t1).count() / 1000000.0;
        cout << "RESULT:recursion_stack:" << ms << endl;
    }

    cout << "BENCHMARK_END" << endl;
    return 0;
}
