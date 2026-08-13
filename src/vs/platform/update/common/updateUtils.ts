/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

export interface IVersion {
	major: number;
	minor: number;
	patch: number;
}

/**
 * Parses a version string in the format "major.minor.patch" and returns an object with the components.
 */
export function tryParseVersion(version: string | undefined): IVersion | undefined {
	if (version === undefined) {
		return undefined;
	}

	const match = /^(\d{1,10})\.(\d{1,10})\.(\d{1,10})/.exec(version);
	if (!match) {
		return undefined;
	}

	try {
		return {
			major: parseInt(match[1]),
			minor: parseInt(match[2]),
			patch: parseInt(match[3])
		};
	} catch {
		return undefined;
	}
}

/**
 * Determines whether there is a major or minor version change between two versions.
 */
export function isMajorMinorVersionChange(previousVersion?: string, newVersion?: string): boolean {
	const previous = tryParseVersion(previousVersion);
	const current = tryParseVersion(newVersion);
	return !!previous && !!current && (previous.major !== current.major || previous.minor !== current.minor);
}

export interface IRelaxedUpdateDecision {
	/** Whether the available update should be held off (not downloaded, not surfaced) for now. */
	readonly holdOff: boolean;
	/** When set, the calendar month that should be recorded as the last prompted month. */
	readonly recordMonth?: string;
	/** When set, the calendar day that should be recorded as the last prompted day. */
	readonly recordDay?: string;
}

/**
 * Pure decision policy for the 'relaxed' update mode:
 * - Explicit (user-initiated) checks and non-relaxed modes never hold off.
 * - Patch updates for the current version (same major.minor) are surfaced at most once
 *   per calendar day.
 * - Minor/major updates are surfaced at most once per calendar month.
 *
 * Every surfaced update (patch, minor or major) consumes the day slot, so a patch update
 * that lands on the same day as a minor update is held off until the next day.
 * Only minor/major updates consume the month slot.
 */
export function evaluateRelaxedUpdate(options: {
	readonly mode: string;
	readonly explicit: boolean;
	readonly currentVersion: string | undefined;
	readonly availableVersion: string | undefined;
	readonly currentMonth: string;
	readonly currentDay: string;
	readonly lastPromptedMonth: string | undefined;
	readonly lastPromptedDay: string | undefined;
}): IRelaxedUpdateDecision {
	const { mode, explicit, currentVersion, availableVersion, currentMonth, currentDay, lastPromptedMonth, lastPromptedDay } = options;

	if (explicit || mode !== 'relaxed') {
		return { holdOff: false };
	}

	// Patch updates for the current version are surfaced at most once per calendar day.
	if (!isMajorMinorVersionChange(currentVersion, availableVersion)) {
		if (lastPromptedDay === currentDay) {
			return { holdOff: true };
		}

		return { holdOff: false, recordDay: currentDay };
	}

	// Minor/major updates are surfaced at most once per calendar month.
	if (lastPromptedMonth === currentMonth) {
		return { holdOff: true };
	}

	return { holdOff: false, recordMonth: currentMonth, recordDay: currentDay };
}
