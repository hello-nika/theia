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

import { StartupSkeletonStorageKeyProviderImpl } from '@theia/core/lib/browser/startup-skeleton';
import { inject, injectable, postConstruct } from '@theia/core/shared/inversify';
import { WorkspaceService } from './workspace-service.js';

/**
 * Takes the key of the startup skeleton from the URL again when the workspace moves to another location, as an
 * untitled workspace does when it is saved, so that the next start of the workspace shows its last layout.
 */
@injectable()
export class WorkspaceStartupSkeletonStorageKeyProvider extends StartupSkeletonStorageKeyProviderImpl {

    @inject(WorkspaceService)
    protected readonly workspaceService: WorkspaceService;

    @postConstruct()
    protected init(): void {
        // `WorkspaceService.save` fires the event again once the URL names the new location.
        this.workspaceService.onWorkspaceLocationChanged(() => {
            if (this.storageKey !== undefined) {
                this.storageKey = this.getStorageKeyOfUrl();
            }
        });
    }

}
