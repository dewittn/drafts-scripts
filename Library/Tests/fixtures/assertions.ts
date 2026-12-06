class TestAssertions {
  /**
   * @param {string} testName
   */
  constructor(testName) {
    this.testName = testName;
    this.passed = 0;
    this.failed = 0;
    this.errors = [];
    this.startTime = Date.now();

    console.log('='.repeat(60));
    console.log(`Running: ${testName}`);
    console.log('='.repeat(60));
  }

  /**
   * @param {boolean} condition
   * @param {string} message
   */
  assert(condition, message) {
    if (condition) {
      console.log(`✅ ${message}`);
      this.passed++;
    } else {
      const error = `❌ ${message}`;
      console.log(error);
      this.errors.push(error);
      this.failed++;
    }
  }

  /**
   * @param {*} actual
   * @param {*} expected
   * @param {string} message
   */
  assertEqual(actual, expected, message) {
    const condition = actual === expected;
    if (!condition) {
      message += ` (expected: ${JSON.stringify(expected)}, got: ${JSON.stringify(actual)})`;
    }
    this.assert(condition, message);
  }

  /**
   * @param {*} actual
   * @param {*} expected
   * @param {string} message
   */
  assertDeepEqual(actual, expected, message) {
    const actualJson = JSON.stringify(actual);
    const expectedJson = JSON.stringify(expected);
    const condition = actualJson === expectedJson;
    if (!condition) {
      message += `\n  Expected: ${expectedJson}\n  Got: ${actualJson}`;
    }
    this.assert(condition, message);
  }

  /**
   * @param {string[]} actual
   * @param {string[]} expected
   * @param {string} message
   */
  assertLines(actual, expected, message) {
    const condition = JSON.stringify(actual) === JSON.stringify(expected);
    if (!condition) {
      message += `\n  Lines differ (- expected, + got):\n${TestAssertions.lineDiff(expected, actual).join('\n')}`;
    }
    this.assert(condition, message);
  }

  /**
   * @param {string[]} expected
   * @param {string[]} actual
   * @returns {string[]}
   */
  static lineDiff(expected, actual) {
    const common = Array.from({ length: expected.length + 1 }, () => new Array(actual.length + 1).fill(0));
    for (let i = expected.length - 1; i >= 0; i--) {
      for (let j = actual.length - 1; j >= 0; j--) {
        common[i][j] = expected[i] === actual[j] ? common[i + 1][j + 1] + 1 : Math.max(common[i + 1][j], common[i][j + 1]);
      }
    }

    const lines = [];
    let i = 0;
    let j = 0;
    while (i < expected.length || j < actual.length) {
      if (i < expected.length && j < actual.length && expected[i] === actual[j]) {
        lines.push(`      ${expected[i]}`);
        i++;
        j++;
      } else if (j < actual.length && (i == expected.length || common[i][j + 1] >= common[i + 1][j])) {
        lines.push(`    + ${actual[j]}`);
        j++;
      } else {
        lines.push(`    - ${expected[i]}`);
        i++;
      }
    }
    return lines;
  }

  /**
   * @param {*} value
   * @param {string} message
   */
  assertTruthy(value, message) {
    this.assert(!!value, message);
  }

  /**
   * @param {*} value
   * @param {string} message
   */
  assertFalsy(value, message) {
    this.assert(!value, message);
  }

  /**
   * @param {Function} fn
   * @param {string} message
   * @param {string} [expectedError]
   */
  assertThrows(fn, message, expectedError = null) {
    try {
      fn();
      this.assert(false, message + ' (no error thrown)');
    } catch (e) {
      if (expectedError && !e.message.includes(expectedError)) {
        this.assert(false, message + ` (expected error containing "${expectedError}", got: "${e.message}")`);
      } else {
        this.assert(true, message);
      }
    }
  }

  /**
   * @param {Function} fn
   * @param {string} message
   */
  assertDoesNotThrow(fn, message) {
    try {
      fn();
      this.assert(true, message);
    } catch (e) {
      this.assert(false, message + ` (unexpected error: ${e.message})`);
    }
  }

  /**
   * @param {*} value
   * @param {string} message
   */
  assertNullish(value, message) {
    this.assert(value === null || value === undefined, message);
  }

  /**
   * @param {*} value
   * @param {string} message
   */
  assertNotNullish(value, message) {
    this.assert(value !== null && value !== undefined, message);
  }

  /**
   * @param {Array} array
   * @param {*} value
   * @param {string} message
   */
  assertIncludes(array, value, message) {
    const condition = Array.isArray(array) && array.includes(value);
    if (!condition) {
      message += ` (array does not include ${JSON.stringify(value)})`;
    }
    this.assert(condition, message);
  }

  /**
   * @param {Array} array
   * @param {*} value
   * @param {string} message
   */
  assertContains(array, value, message) {
    this.assertIncludes(array, value, message);
  }

  /**
   * @param {Array} array
   * @param {number} expectedLength
   * @param {string} message
   */
  assertArrayLength(array, expectedLength, message) {
    const condition = Array.isArray(array) && array.length === expectedLength;
    if (!condition) {
      const actualLength = Array.isArray(array) ? array.length : 'not an array';
      message += ` (expected length: ${expectedLength}, got: ${actualLength})`;
    }
    this.assert(condition, message);
  }

  /**
   * @param {Object} obj
   * @param {string} property
   * @param {string} message
   */
  assertHasProperty(obj, property, message) {
    const condition = obj && Object.prototype.hasOwnProperty.call(obj, property);
    if (!condition) {
      message += ` (object missing property "${property}")`;
    }
    this.assert(condition, message);
  }

  /**
   * @param {*} value
   * @param {string} type
   * @param {string} message
   */
  assertType(value, type, message) {
    const actualType = typeof value === 'object' && value !== null
      ? value.constructor.name
      : typeof value;
    const condition = actualType === type;
    if (!condition) {
      message += ` (expected type ${type}, got ${actualType})`;
    }
    this.assert(condition, message);
  }

  /**
   * @param {string} sectionName
   */
  section(sectionName) {
    console.log(`\n--- ${sectionName} ---`);
  }

  /**
   * @param {string} message
   */
  info(message) {
    console.log(`ℹ️  ${message}`);
  }

  summary() {
    const duration = Date.now() - this.startTime;

    console.log('\n' + '='.repeat(60));
    console.log(`Test Summary: ${this.testName}`);
    console.log('='.repeat(60));
    console.log(`✅ Passed: ${this.passed}`);
    console.log(`❌ Failed: ${this.failed}`);
    console.log(`⏱️  Duration: ${duration}ms`);

    if (this.failed > 0) {
      console.log('\n' + '⚠️  Failed Tests:');
      this.errors.forEach((err, idx) => {
        console.log(`  ${idx + 1}. ${err}`);
      });
      console.log('='.repeat(60));
      throw new Error(`${this.failed} test(s) failed in ${this.testName}`);
    } else {
      console.log('\n✨ All tests passed!');
      console.log('='.repeat(60));
    }
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = TestAssertions;
}
