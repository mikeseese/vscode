/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { evaluateRelaxedUpdate } from '../../common/updateUtils.js';

suite('evaluateRelaxedUpdate', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const base = {
		mode: 'relaxed',
		explicit: false,
		currentVersion: '1.90.0',
		currentMonth: '2026-5',
		currentDay: '2026-5-12',
		lastPromptedMonth: undefined as string | undefined,
		lastPromptedDay: undefined as string | undefined,
	};

	test('never holds off when mode is not relaxed', () => {
		for (const mode of ['none', 'manual', 'start', 'default']) {
			const decision = evaluateRelaxedUpdate({ ...base, mode, availableVersion: '1.91.0', lastPromptedMonth: '2026-5', lastPromptedDay: '2026-5-12' });
			assert.deepStrictEqual(decision, { holdOff: false });
		}
	});

	test('never holds off for explicit checks', () => {
		const decision = evaluateRelaxedUpdate({ ...base, explicit: true, availableVersion: '1.91.0', lastPromptedMonth: '2026-5', lastPromptedDay: '2026-5-12' });
		assert.deepStrictEqual(decision, { holdOff: false });
	});

	test('patch update is surfaced within the monthly quiet window and records only the day', () => {
		const decision = evaluateRelaxedUpdate({ ...base, availableVersion: '1.90.3', lastPromptedMonth: '2026-5' });
		// patch updates must not record the month, so the monthly minor/major prompt is preserved
		assert.deepStrictEqual(decision, { holdOff: false, recordDay: '2026-5-12' });
	});

	test('patch update is held off when already prompted today', () => {
		const decision = evaluateRelaxedUpdate({ ...base, availableVersion: '1.90.3', lastPromptedDay: '2026-5-12' });
		assert.deepStrictEqual(decision, { holdOff: true });
	});

	test('patch update is surfaced again the next day', () => {
		const decision = evaluateRelaxedUpdate({ ...base, availableVersion: '1.90.3', currentDay: '2026-5-13', lastPromptedDay: '2026-5-12' });
		assert.deepStrictEqual(decision, { holdOff: false, recordDay: '2026-5-13' });
	});

	test('minor update is surfaced and records the month and day when none recorded yet', () => {
		const decision = evaluateRelaxedUpdate({ ...base, availableVersion: '1.91.0' });
		assert.deepStrictEqual(decision, { holdOff: false, recordMonth: '2026-5', recordDay: '2026-5-12' });
	});

	test('major update is surfaced and records the month and day when none recorded yet', () => {
		const decision = evaluateRelaxedUpdate({ ...base, availableVersion: '2.0.0' });
		assert.deepStrictEqual(decision, { holdOff: false, recordMonth: '2026-5', recordDay: '2026-5-12' });
	});

	test('patch update is held off on the same day a minor update was surfaced', () => {
		// 1.90.0 -> 1.91.0 surfaced today, then 1.91.1 becomes available the same day
		const decision = evaluateRelaxedUpdate({ ...base, currentVersion: '1.91.0', availableVersion: '1.91.1', lastPromptedMonth: '2026-5', lastPromptedDay: '2026-5-12' });
		assert.deepStrictEqual(decision, { holdOff: true });
	});

	test('minor update is held off when already prompted this calendar month', () => {
		const decision = evaluateRelaxedUpdate({ ...base, availableVersion: '1.91.0', currentDay: '2026-5-20', lastPromptedMonth: '2026-5', lastPromptedDay: '2026-5-12' });
		assert.deepStrictEqual(decision, { holdOff: true });
	});

	test('minor update is surfaced again in a new calendar month', () => {
		const decision = evaluateRelaxedUpdate({ ...base, availableVersion: '1.91.0', currentMonth: '2026-6', currentDay: '2026-6-1', lastPromptedMonth: '2026-5', lastPromptedDay: '2026-5-12' });
		assert.deepStrictEqual(decision, { holdOff: false, recordMonth: '2026-6', recordDay: '2026-6-1' });
	});

	test('unparseable available version is treated as a patch', () => {
		const decision = evaluateRelaxedUpdate({ ...base, availableVersion: undefined, lastPromptedMonth: '2026-5' });
		assert.deepStrictEqual(decision, { holdOff: false, recordDay: '2026-5-12' });
	});
});
