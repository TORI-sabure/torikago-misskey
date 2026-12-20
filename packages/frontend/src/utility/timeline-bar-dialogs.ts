/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { defineAsyncComponent } from 'vue';
import * as os from '@/os.js';
import type { TimelineBarTargetType } from '@/utility/timeline-bar.js';

/**
 * アイコンを一覧から選ぶ。キャンセルしたときは null。
 */
export function pickTimelineBarIcon(current?: string): Promise<string | null> {
	return new Promise(resolve => {
		const { dispose } = os.popup(defineAsyncComponent(() => import('@/components/MkTimelineBarIconPickerDialog.vue')), {
			current,
		}, {
			done: icon => {
				resolve(icon);
			},
			close: () => {
				resolve(null);
			},
			closed: () => dispose(),
		});
	});
}

export type TimelineBarTargetSelectResult = { targetId: string; name: string; icon: string };

/**
 * タイムラインバーに置くリスト・アンテナ・チャンネルとアイコンを選ぶ。キャンセルしたときは null。
 */
export function selectTimelineBarTarget(props: {
	type: TimelineBarTargetType;
	excludeIds?: string[];
	initialTargetId?: string;
	initialTargetName?: string;
	initialIcon?: string;
	includeFeatured?: boolean;
}): Promise<TimelineBarTargetSelectResult | null> {
	return new Promise(resolve => {
		const { dispose } = os.popup(defineAsyncComponent(() => import('@/components/MkTimelineBarTargetSelectDialog.vue')), props, {
			done: result => {
				resolve(result);
			},
			close: () => {
				resolve(null);
			},
			closed: () => dispose(),
		});
	});
}
