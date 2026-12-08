// *****************************************************************************
// Copyright (C) 2026 STMicroelectronics and others.
//
// This program and the accompanying materials are made available under the
// terms of the Eclipse Public License v. 2.0 which is available at
// http://www.eclipse.org/legal/epl-2.0.
//
// This Source Code may also be made available under the following Secondary
// Licenses when the conditions for such availability set forth in the Eclipse
// Public License v. 2.0 are satisfied: GNU General Public License, version 2
// with the GNU Classpath Exception which is available at
// https://www.gnu.org/software/classpath/license.html.
//
// SPDX-License-Identifier: EPL-2.0 OR GPL-2.0-only WITH Classpath-exception-2.0
// *****************************************************************************

import { expect } from 'chai';
import { Emitter } from '@theia/core/lib/common/event';
import { enableJSDOM } from '@theia/core/lib/browser/test/jsdom';
import type { FileStat } from '@theia/filesystem/lib/common/files';
import type { WorkspaceStartupSkeletonStorageKeyProvider } from './workspace-startup-skeleton-storage-key-provider.js';

describe('WorkspaceStartupSkeletonStorageKeyProvider', () => {

    let disableJSDOM: () => void;
    let ProviderClass: typeof WorkspaceStartupSkeletonStorageKeyProvider;
    let onWorkspaceLocationChanged: Emitter<FileStat | undefined>;
    let provider: WorkspaceStartupSkeletonStorageKeyProvider;

    before(async () => {
        // the shell's and the workspace service's modules need the DOM when they are loaded
        disableJSDOM = enableJSDOM();
        ({ WorkspaceStartupSkeletonStorageKeyProvider: ProviderClass } = await import('./workspace-startup-skeleton-storage-key-provider.js'));
    });

    after(() => {
        disableJSDOM();
    });

    beforeEach(() => {
        onWorkspaceLocationChanged = new Emitter<FileStat | undefined>();
        provider = new ProviderClass();
        Object.assign(provider, { workspaceService: { onWorkspaceLocationChanged: onWorkspaceLocationChanged.event } });
        (provider as unknown as { init(): void }).init();
    });

    it('gives the key of the location that the workspace moved to', () => {
        window.location.hash = '/workspace/a';
        expect(provider.getStorageKey()).to.equal('theia.startupSkeleton:#/workspace/a');

        // saving an untitled workspace or "Save Workspace As" changes the hash within the session
        window.location.hash = '/workspace/b.theia-workspace';
        onWorkspaceLocationChanged.fire(undefined);

        expect(provider.getStorageKey()).to.equal('theia.startupSkeleton:#/workspace/b.theia-workspace');
    });

    it('keeps the key when the URL changes without a move of the workspace', () => {
        window.location.hash = '/workspace/a';
        expect(provider.getStorageKey()).to.equal('theia.startupSkeleton:#/workspace/a');

        // opening another workspace in the same window sets the hash before it reloads
        window.location.hash = '/workspace/b';

        expect(provider.getStorageKey()).to.equal('theia.startupSkeleton:#/workspace/a');
    });

    it('does not take a key for a move before it is first asked for one', () => {
        // the workspace service reports its location while it starts, before it sets the hash
        window.location.hash = '';
        onWorkspaceLocationChanged.fire(undefined);
        window.location.hash = '/workspace/a';

        expect(provider.getStorageKey()).to.equal('theia.startupSkeleton:#/workspace/a');
    });

});
