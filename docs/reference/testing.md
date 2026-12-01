# Drafts Scripts Test Suite

This directory contains comprehensive tests for the Drafts scripts project, organized into unit tests, integration tests, and shared test infrastructure.

## Directory Structure

```
Library/Tests/
├── unit/                           # Unit tests (isolated components)
│   ├── cp/                        # Content Pipeline unit tests
│   │   ├── statuses-test.js      # Statuses class tests
│   │   ├── destinations-test.js  # Destinations class tests
│   │   └── text-utilities-test.js # TextUtilities class tests
│   ├── bvr/                       # BVR unit tests
│   └── shared/                    # Shared infrastructure unit tests
├── integration/                    # Integration tests (end-to-end workflows)
│   ├── cp/                        # Content Pipeline integration tests
│   │   └── convert-draft-to-sheet-test.js
│   └── bvr/                       # BVR integration tests
├── fixtures/                       # Test infrastructure
│   ├── assertions.js              # TestAssertions framework
│   ├── testData.js                # Test data loader
│   └── mocks.js                   # Mock service implementations
├── cp/                            # Old tests (being migrated)
├── _archived/                     # Archived/deprecated tests
├── MIGRATION_PLAN.md              # Phase 1 migration plan
└── README.md                      # This file
```

## Quick Start

### Running Tests Locally

`bun run test` runs the unit tests under Bun with a Drafts-style `require()` shim (`scripts/test-runner.js`). `bun run test <filter>` runs only matching files, and `--all` adds the integration tests. Tests that touch Drafts objects (Draft, editor, app, Prompt, ...) are reported as "needs Drafts" rather than failing.

### Running Tests in Drafts

Run "needs Drafts" tests inside the app with the Eval Draft probe described in [Drafts Runtime Behavior](drafts-runtime.md#testing-inside-drafts-with-the-eval-draft-action). It works through the Drafts MCP server and reads the output back, one test file per run.

### Test Output

Tests use the `TestAssertions` framework which provides:
- ✅ Visual pass/fail indicators
- Detailed failure messages with expected vs actual values
- Section organization for clarity
- Summary statistics with duration

Example output:
```
============================================================
Running: Statuses Unit Tests
============================================================

--- Initialization ---
✅ Statuses instance created
✅ Status list initialized
✅ Status list is an array

--- Status List Contents ---
✅ Status list has correct length
ℹ️  Expected statuses: Developing, Drafting, Writing, Editing, Publishing
✅ Status list contains "Developing"
✅ Status list contains "Drafting"

============================================================
Test Summary: Statuses Unit Tests
============================================================
✅ Passed: 15
❌ Failed: 0
⏱️  Duration: 124ms

✨ All tests passed!
============================================================
```

## Test Types

### Unit Tests

Unit tests verify individual components in isolation with all dependencies mocked.

**Characteristics:**
- Fast execution
- No external dependencies (Airtable, Ulysses, etc.)
- Uses mock services from `fixtures/mocks.js`
- Tests single class or module
- Located in `unit/{module}/`

**Example:** `unit/cp/statuses-test.js`
```javascript
// Load test infrastructure
require("../../fixtures/assertions.js");
require("../../fixtures/testData.js");
require("../../fixtures/mocks.js");

// Load ServiceContainer
require("shared/core/ServiceContainer.js");

// Load component under test
require("modules/cp/core/Statuses.js");

const test = new TestAssertions('Statuses Unit Tests');

// Setup
const container = ServiceContainer.getInstance();
container.reset();

// Register mocks
const mockUI = createMockUI({ debug: true });
container.register('cpUI', () => mockUI, true);

// Run tests
test.section('Initialization');
test.assertNotNullish(statuses, 'Statuses created');
// ... more tests

test.summary();
```

### Integration Tests

Integration tests verify end-to-end workflows with multiple components working together.

**Characteristics:**
- Tests complete workflows
- Uses mock external services (Ulysses, database)
- Tests component interactions
- Located in `integration/{module}/`

**Example:** `integration/cp/convert-draft-to-sheet-test.js`
```javascript
// Tests the complete workflow of converting a Draft to a Ulysses sheet
// Includes: document loading, conversion, saving, metadata transfer
```

## Test Infrastructure

### TestAssertions Framework (`fixtures/assertions.js`)

Provides assertion methods for testing:

```javascript
const test = new TestAssertions('My Test');

// Basic assertions
test.assert(condition, 'message');
test.assertEqual(actual, expected, 'message');
test.assertNotEqual(actual, expected, 'message');

// Nullish checks
test.assertNullish(value, 'message');
test.assertNotNullish(value, 'message');

// Type checking
test.assertType(value, 'string', 'message');
test.assertType(obj, 'Statuses', 'message');

// Array/Collection
test.assertIncludes(array, value, 'message');
test.assertArrayLength(array, 5, 'message');

// Functions
test.assertThrows(() => fn(), 'message');
test.assertDoesNotThrow(() => fn(), 'message');

// Organization
test.section('Section Name');
test.info('Informational message');

// Required at end
test.summary(); // Throws if any test failed
```

### Test Data Loader (`fixtures/testData.js`)

Loads standardized test data from JSON files (compiled from YAML):

```javascript
// Load test data helper
const testDataHelper = createCPTestData();

// Get settings
const settings = testDataHelper.getSettings();

// Get destinations for a table
const destinations = testDataHelper.getDestinationsData('table1');

// Get mock records
const mockRecords = testDataHelper.getAllMockRecords();
const record = testDataHelper.getMockRecord('TEST-UUID-001');

// Get copies (to avoid mutations)
const settingsCopy = testDataHelper.getSettingsCopy();
```

### Mock Services (`fixtures/mocks.js`)

Provides mock implementations of external services:

**MockUI:**
```javascript
const mockUI = createMockUI({ debug: true });

// Configure responses
mockUI.setPromptResponse('Select Status:', 'Writing');

// Verify interactions
const prompts = mockUI.getInteractionsByType('prompt');
```

**MockDatabase:**
```javascript
const mockDB = createMockDatabase(mockRecords, { debug: true });

// Query operations
const record = mockDB.retrieveRecordByDocID(doc);

// Verify queries
const queries = mockDB.getQueriesByType('getByDocID');
```

**MockUlysses:**
```javascript
const mockUlysses = createMockUlysses({ debug: true });

// Create sheets
const sheet = mockUlysses.newSheet(content, groupID);

// Verify operations
const ops = mockUlysses.getOperationsByType('newSheet');
```

**MockFileSystem:**
```javascript
const mockFS = createMockFileSystem(testData, { debug: true });

// File operations
const content = mockFS.readFile('/path/to/file.json');
mockFS.writeFile('/path/to/file.json', newContent);

// Verify operations
const reads = mockFS.getOperationsByType('read');
```

## ServiceContainer Pattern

All tests use the ServiceContainer dependency injection framework:

```javascript
// Get the container and start from a clean slate
const container = ServiceContainer.getInstance();
container.reset();

// Register test mocks (override real services)
container.register('cpUI', () => createMockUI({ debug: true }), true);
container.register('cpDatabase', () => createMockDatabase(records), true);
container.register('ulysses', () => createMockUlysses({ debug: true }), true);

// Construct the code under test. Its constructor only registers the
// real services that haven't already been registered, so mocks win.
const contentPipeline = new ContentPipeline();
const statuses = contentPipeline.statuses;
```

**Why ServiceContainer?**
- Consistent dependency injection
- Easy to swap real services for mocks
- Lazy initialization (services created on first use)
- Testable architecture

## Test Data

Test data is managed in YAML files and compiled to JSON:

**Source:** `Library/Data/tests/cp-test-data.yaml`
**Compiled:** `Library/Data/tests/cp-test-data.json`
**Build:** `bun run sync` (or `bun run yaml2json`)

**Structure:**
```yaml
settings:
  defaultTag: "In Pipeline"
  statuses:
    statusList:
      - Developing
      - Drafting
      - Writing

destinations:
  table1:
    "Test Destination":
      groupID: "test-group-id"
      airtableName: "Test Table"

mockRecords:
  - docID: "TEST-UUID-001"
    title: "Test Draft 1"
    status: "Writing"
```

## Writing New Tests

### Unit Test Template

```javascript
/**
 * [Component] Unit Test
 *
 * Tests [Component] in isolation with mock dependencies.
 * Verifies: [list key behaviors]
 */

require("../../fixtures/assertions.js");
require("../../fixtures/testData.js");
require("../../fixtures/mocks.js");
require("shared/core/ServiceContainer.js");
require("modules/path/to/Component.js");

const test = new TestAssertions('[Component] Unit Tests');

// Setup
const container = ServiceContainer.getInstance();
container.reset();

// Register mocks
const mockUI = createMockUI({ debug: true });
container.register('cpUI', () => mockUI, true);

// Create component
const component = new Component(dependencies);

// Test sections
test.section('Initialization');
// ... assertions

test.summary();
```

### Integration Test Template

```javascript
/**
 * [Workflow] Integration Test
 *
 * Tests end-to-end workflow: [description]
 * Dependencies: [external services needed]
 */

require("../../fixtures/assertions.js");
require("../../fixtures/testData.js");
require("../../fixtures/mocks.js");
require("shared/core/ServiceContainer.js");

// Load required modules
require("modules/cp/core/ContentPipeline.js");

const test = new TestAssertions('[Workflow] Integration Test');

// Setup
const container = ServiceContainer.getInstance();
container.reset();

// Register mocks
container.register('cpDatabase', () => createMockDatabase(records), true);
container.register('ulysses', () => createMockUlysses({ debug: true }), true);

// Construct the code under test. Its constructor only registers the
// real services that haven't already been registered, so mocks win.
const contentPipeline = new ContentPipeline();

// Test workflow
test.section('Setup');
// ... test steps

test.summary();
```

## Best Practices

### 1. Always Use ServiceContainer

```javascript
// ❌ BAD - Manual instantiation
const statuses = new Statuses(dependencies);

// ✅ GOOD - Mocks registered in the container, real wiring from ContentPipeline
const contentPipeline = new ContentPipeline();
const statuses = contentPipeline.statuses;
```

### 2. Always Use Mock External Services

```javascript
// ❌ BAD - Real Ulysses (makes x-callback-url calls!)
const ulysses = new Ulysses();

// ✅ GOOD - MockUlysses
const mockUlysses = createMockUlysses({ debug: true });
container.register('ulysses', () => mockUlysses, true);
```

The Ulysses integration tests also register mock settings, so the real settings file is never read.

### 3. Use Standardized Test Data

```javascript
// ❌ BAD - Hardcoded test data
const settings = { statuses: { statusList: ['A', 'B'] } };

// ✅ GOOD - Centralized test data
const testDataHelper = createCPTestData();
const settings = testDataHelper.getSettings();
```

### 4. Cache Values Before Modifications

```javascript
// ❌ BAD - Shared object reference issues
const record = { docID: testDraft.uuid };
const doc1 = factory.load(record);
const doc2 = factory.load(record); // Shares same record object!
doc2.record.docID = 'new-id'; // Modifies doc1's record too!

// ✅ GOOD - Cache values before modifications
const originalDocID = doc1.docID;
doc2.record.docID = 'new-id';
test.assertNotEqual(doc1.docID, originalDocID); // Safe
```

The same applies after a conversion: `activeDoc` and the new document share one record object, and setting the record changes its `docID` to the new sheet's. Read any document IDs you need before the record changes.

### 5. Use Descriptive Test Names

```javascript
// ❌ BAD
test.assert(list.length === 6, 'works');

// ✅ GOOD
test.assertEqual(list.length, 6, 'Status list contains 6 items');
```

### 6. Organize with Sections

```javascript
test.section('Initialization');
// ... initialization tests

test.section('Validation');
// ... validation tests

test.section('Error Handling');
// ... error tests
```

### 7. Always End with summary()

```javascript
// Required! Throws if any test failed
test.summary();
```

## Common Pitfalls

### Typo: textUtilities vs textUltilities

```javascript
// ❌ WRONG (common typo that caused bugs!)
dependencies['textUltilities'] = new TextUtilities();

// ✅ CORRECT
dependencies['textUtilities'] = new TextUtilities();
```

### Using Real Ulysses in Tests

```javascript
// ❌ WRONG - Makes actual x-callback-url calls
const ulysses = new Ulysses();

// ✅ CORRECT - Uses mock
const mockUlysses = createMockUlysses({ debug: true });
```

### Missing defaultTag

```javascript
// ❌ WRONG - Many classes expect defaultTag
const dependencies = { ui, fileSystem, settings, tableName };

// ✅ CORRECT
const dependencies = {
  ui,
  fileSystem,
  settings,
  tableName,
  defaultTag: settings.defaultTag,
};
```

## Migration Status

See [MIGRATION_PLAN.md](./MIGRATION_PLAN.md) for detailed migration status and priorities.

### ✅ Completed
- Test infrastructure (assertions, testData, mocks)
- Test data YAML and JSON compilation
- Unit tests: TextUtilities, Statuses, Destinations
- Integration tests: Convert Draft to Sheet
- Test wrappers updated

### 🚧 In Progress
- Additional integration tests (add-draft-to-pipeline, open-documents, etc.)
- Database connection tests
- Document lifecycle tests

### 📋 Planned
- BVR module tests
- Shared infrastructure tests
- Full test coverage for all components

## Running the Full Test Suite

`bun run test --all` runs every unit and integration test locally and prints a pass, fail, and "needs Drafts" summary. See [Running Tests Locally](#running-tests-locally).

## Contributing

When adding new tests:

1. Use the appropriate template (unit vs integration)
2. Follow the ServiceContainer pattern
3. Use standardized test data
4. Include all required dependencies
5. Add descriptive test names and sections
6. Always end with `test.summary()`
7. Update test wrapper in `Library/Scripts/cp/tests/`
8. Update this README if needed

## Resources

- **Testing Guide:** `.claude/prompts/testing-guide.md` - Comprehensive guide
- **ServiceContainer Docs:** `Library/Scripts/shared/core/ServiceContainer.js`
- **Example Tests:**
  - Unit: `unit/cp/text-utilities-test.js`
  - Integration: `integration/cp/convert-draft-to-sheet-test.js`

## Questions?

Refer to:
1. `.claude/prompts/testing-guide.md` for detailed patterns
2. Existing test files for examples
3. `fixtures/` directory for infrastructure details
