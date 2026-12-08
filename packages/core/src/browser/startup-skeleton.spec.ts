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
import { Disposable } from '../common/disposable.js';
import { Deferred } from '../common/promise-util.js';
import { enableJSDOM } from './test/jsdom.js';
import type { FrontendApplication } from './frontend-application.js';
import type { StartupSkeletonContribution } from './startup-skeleton.js';

describe('StartupSkeletonContribution', () => {

    let disableJSDOM: () => void;
    let StartupSkeletonContributionClass: typeof StartupSkeletonContribution;
    let ready: Deferred<void>;
    let contribution: StartupSkeletonContribution;

    before(async () => {
        // the shell's modules need the DOM when they are loaded
        disableJSDOM = enableJSDOM();
        ({ StartupSkeletonContribution: StartupSkeletonContributionClass } = await import('./startup-skeleton.js'));
    });

    after(() => {
        disableJSDOM();
    });

    beforeEach(() => {
        window.localStorage.clear();
        window.location.hash = '';
        ready = new Deferred<void>();
        contribution = new StartupSkeletonContributionClass();
        Object.assign(contribution, {
            shell: { isAttached: true, isVisible: true },
            themeService: { onDidColorThemeChange: () => Disposable.NULL },
            stateService: { reachedState: () => ready.promise }
        });
    });

    async function startAndReady(): Promise<void> {
        contribution.onStart({} as FrontendApplication);
        ready.resolve();
        await ready.promise;
    }

    it('stores the record under the key of the workspace that the window opened', async () => {
        window.location.hash = '/workspace/a';
        await startAndReady();
        expect(window.localStorage.getItem('theia.startupSkeleton:#/workspace/a')).to.be.a('string');
        expect(window.localStorage.getItem('theia.startupSkeleton')).to.be.a('string');
    });

    it('stores the record at the end of the session under the key of the workspace that the window opened', async () => {
        window.location.hash = '/workspace/a';
        await startAndReady();
        window.localStorage.clear();

        // opening another workspace in the same window sets the hash before it reloads
        window.location.hash = '/workspace/b';
        contribution.onStop();

        expect(window.localStorage.getItem('theia.startupSkeleton:#/workspace/a')).to.be.a('string');
        expect(window.localStorage.getItem('theia.startupSkeleton:#/workspace/b')).to.be.null;
    });

    it('does not store a record when the session ends before the application is ready', () => {
        window.location.hash = '/workspace/a';
        contribution.onStart({} as FrontendApplication);
        contribution.onStop();

        expect(window.localStorage.length).to.equal(0);
    });

});
