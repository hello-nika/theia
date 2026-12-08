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
import { ApplicationPackage } from '@theia/application-package';
import { FrontendGenerator } from './frontend-generator';

class TestFrontendGenerator extends FrontendGenerator {
    indexHtml(): Promise<string> {
        return this.compileIndexHtml(new Map());
    }
}

function createPackage(preloadTemplate?: string): ApplicationPackage {
    // The page only looks at the generator and frontend configuration, so stub those
    // instead of loading a real application from disk.
    const pck = Object.create(ApplicationPackage.prototype) as ApplicationPackage;
    Object.defineProperty(pck, 'props', {
        value: {
            generator: { config: { preloadTemplate } },
            frontend: { config: { applicationName: 'Test' } }
        }
    });
    return pck;
}

describe('FrontendGenerator', () => {

    describe('index.html', () => {

        it('preloads the stylesheet for the default loading indicator', async () => {
            const html = await new TestFrontendGenerator(createPackage()).indexHtml();
            expect(html).to.contain('<link rel="preload" as="style" href="./bundle.css"');
            expect(html).not.to.contain('<link rel="stylesheet"');
            expect(html).to.contain('theia-preload-default');
        });

        it('links the stylesheet for a preload template', async () => {
            const html = await new TestFrontendGenerator(createPackage('<div class="my-loader"></div>')).indexHtml();
            expect(html).to.contain('<link rel="stylesheet" href="./bundle.css">');
            expect(html).not.to.contain('rel="preload"');
            expect(html).not.to.contain('data-theia-stylesheet');
            expect(html).not.to.contain('<style>');
            expect(html).to.contain('<div class="theia-preload"><div class="my-loader"></div></div>');
        });

    });

});
