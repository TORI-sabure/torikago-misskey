<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<div v-if="callSession.joined && callSession.channelId != null" :class="$style.root" role="button" tabindex="0" @click="openChannel()" @keydown.enter="openChannel()">
	<i class="ti ti-phone-call ti-fw" :class="$style.icon"></i>
	<div :class="$style.body">
		<div :class="$style.name">{{ i18n.tsx.channelCallOngoingIn({ name: callSession.channelName }) }}</div>
		<div :class="$style.count">{{ i18n.tsx.channelCallInProgress({ count: callSession.participants.length }) }}</div>
	</div>
	<div :class="$style.actions" @click.stop @keydown.stop>
		<MkButton rounded :disabled="callSession.busy" @click="toggleMute()"><i :class="callSession.muted ? 'ti ti-microphone-off' : 'ti ti-microphone'"></i> {{ callSession.muted ? i18n.ts.channelCallUnmute : i18n.ts.channelCallMute }}</MkButton>
		<MkButton rounded danger :disabled="callSession.busy" @click="leaveCall()"><i class="ti ti-phone-off"></i> {{ i18n.ts.channelCallLeave }}</MkButton>
	</div>
</div>
</template>

<script lang="ts" setup>
import MkButton from '@/components/MkButton.vue';
import { i18n } from '@/i18n.js';
import { mainRouter } from '@/router.js';
import { callSession, leaveCall, toggleMute, requestCallTab } from '@/utility/channel-call-session.js';

function openChannel(): void {
	if (callSession.channelId == null) return;
	requestCallTab(callSession.channelId);
	mainRouter.push('/channels/:channelId', { params: { channelId: callSession.channelId } });
}
</script>

<style lang="scss" module>
.root {
	display: flex;
	align-items: center;
	gap: var(--MI-marginHalf);
	padding: var(--MI-marginHalf) var(--MI-margin);
	background: var(--MI_THEME-accentedBg);
	color: var(--MI_THEME-accent);
	cursor: pointer;
	flex-wrap: wrap;
}

.icon {
	font-size: 1.2em;
}

.body {
	flex: 1;
	min-width: 0;
}

.name {
	font-weight: bold;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.count {
	font-size: 0.9em;
	opacity: 0.8;
}

.actions {
	display: flex;
	gap: var(--MI-marginHalf);
	flex-wrap: wrap;
}
</style>
