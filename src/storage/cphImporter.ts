import * as path from 'path';
import * as fs from 'fs';
import { ProblemTests, TestCase } from '../types';

export class CphImporter {
  /**
   * Scans for CPH files associated with the given source file and imports them.
   * CPH stores tests in .cph/ or as hidden files like .<filename>_<hash>.prob
   */
  public static findAndImportCphTests(srcPath: string, workspaceRoot?: string): ProblemTests | null {
    const srcDir = path.dirname(srcPath);
    const fileName = path.basename(srcPath);
    const baseDir = workspaceRoot || srcDir;

    const candidateDirs = [
      path.join(srcDir, '.cph'),
      path.join(baseDir, '.cph'),
      srcDir
    ];

    for (const dir of candidateDirs) {
      if (!fs.existsSync(dir)) continue;

      try {
        const files = fs.readdirSync(dir);
        for (const file of files) {
          // CPH filenames look like: .solution.cpp_123456.prob or solution.cpp.prob
          if (file.includes(fileName) && (file.endsWith('.prob') || file.endsWith('.json'))) {
            const fullPath = path.join(dir, file);
            const content = fs.readFileSync(fullPath, 'utf-8');
            const data = JSON.parse(content);

            if (data && Array.isArray(data.tests)) {
              const testCases: TestCase[] = data.tests.map((t: any, idx: number) => ({
                id: `test-${idx + 1}`,
                input: t.input || '',
                expectedOutput: t.output || ''
              }));

              return {
                srcPath,
                timeLimit: data.timeLimit || 1000,
                memoryLimit: data.memoryLimit || 256,
                testCases: testCases.length > 0 ? testCases : [{ id: 'test-1', input: '', expectedOutput: '' }]
              };
            }
          }
        }
      } catch (err) {
        console.error('Error scanning for CPH tests:', err);
      }
    }

    return null;
  }
}
