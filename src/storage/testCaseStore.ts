import * as path from 'path';
import * as fs from 'fs';
import * as crypto from 'crypto';
import { ProblemTests, TestCase } from '../types';

export class TestCaseStore {
  private static getStoreDir(srcPath: string, workspaceRoot?: string): string {
    const baseDir = workspaceRoot || path.dirname(srcPath);
    const cfTimeDir = path.join(baseDir, '.cftime');
    if (!fs.existsSync(cfTimeDir)) {
      try {
        fs.mkdirSync(cfTimeDir, { recursive: true });
      } catch {}
    }
    return cfTimeDir;
  }

  private static getStoreFilePath(srcPath: string, workspaceRoot?: string): string {
    const cfTimeDir = this.getStoreDir(srcPath, workspaceRoot);
    const fileName = path.basename(srcPath);
    // Hash path to prevent collision if multiple files have same name in different folders
    const hash = crypto.createHash('md5').update(path.normalize(srcPath)).digest('hex').substring(0, 8);
    return path.join(cfTimeDir, `${fileName}_${hash}.json`);
  }

  public static loadTests(
    srcPath: string,
    defaultTimeLimit: number = 1000,
    workspaceRoot?: string
  ): ProblemTests {
    const filePath = this.getStoreFilePath(srcPath, workspaceRoot);

    if (fs.existsSync(filePath)) {
      try {
        const content = fs.readFileSync(filePath, 'utf-8');
        const data = JSON.parse(content);
        return {
          srcPath,
          timeLimit: data.timeLimit || defaultTimeLimit,
          memoryLimit: data.memoryLimit || 256,
          testCases: data.testCases || []
        };
      } catch (err) {
        console.error('Failed to load test cases from', filePath, err);
      }
    }

    // Return empty default tests
    return {
      srcPath,
      timeLimit: defaultTimeLimit,
      memoryLimit: 256,
      testCases: [
        {
          id: 'test-1',
          input: '',
          expectedOutput: ''
        }
      ]
    };
  }

  public static saveTests(
    problemTests: ProblemTests,
    workspaceRoot?: string
  ): void {
    try {
      const filePath = this.getStoreFilePath(problemTests.srcPath, workspaceRoot);
      const data = {
        srcPath: problemTests.srcPath,
        timeLimit: problemTests.timeLimit,
        memoryLimit: problemTests.memoryLimit,
        updatedAt: Date.now(),
        testCases: problemTests.testCases
      };
      fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
    } catch (err) {
      console.error('Failed to save test cases:', err);
    }
  }

  public static deleteTests(srcPath: string, workspaceRoot?: string): void {
    try {
      const filePath = this.getStoreFilePath(srcPath, workspaceRoot);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch (err) {
      console.error('Failed to delete test cases:', err);
    }
  }
}
