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
    indexJs(): string {
        return this.compileIndexJs(new Map(), new Map());
    }
}

function createPackage(preloadTemplate?: string): ApplicationPackage {
    // The page only looks at the generator and frontend configuration, so stub those
    // instead of loading a real application from disk.
    const pck = Object.create(ApplicationPackage.prototype) as ApplicationPackage;
    Object.defineProperties(pck, {
        props: {
            value: {
                generator: { config: { preloadTemplate } },
                frontend: { config: { applicationName: 'Test' } }
            }
        },
        extensionPackages: { value: [] },
        isBrowser: { value: () => true },
        isBrowserOnly: { value: () => false },
        ifElectron: { value: (value: string, defaultValue = '') => defaultValue },
        ifBrowserOnly: { value: (value: string, defaultValue = '') => defaultValue }
    });
    return pck;
}

/** The stylesheet link of the page, as far as `stylesheetLoaded()` of the generated `index.js` uses it. */
class TestStylesheetLink extends EventTarget {
    sheet: object | undefined;
    protected readonly attributes = new Set<string>();
    constructor(public rel: string) {
        super();
    }
    hasAttribute(name: string): boolean {
        return this.attributes.has(name);
    }
    setAttribute(name: string): void {
        this.attributes.add(name);
    }
}

interface StylesheetLoadedTest {
    /** Runs the `onerror` handler that the page gives the link. */
    linkError(link: TestStylesheetLink): void;
    /** Runs `stylesheetLoaded()` of the generated `index.js` and reports whether it settled within a few ticks. */
    stylesheetLoaded(link: TestStylesheetLink): { settled: () => Promise<boolean> };
    errors: string[];
}

async function createStylesheetLoadedTest(): Promise<StylesheetLoadedTest> {
    const generator = new TestFrontendGenerator(createPackage());
    const onerror = /onerror="([^"]*)"/.exec(await generator.indexHtml())![1];
    const indexJs = generator.indexJs();
    const declaration = (name: string): string => new RegExp(`^function ${name}\\(.*\\) \\{$[\\s\\S]*?^\\}$`, 'm').exec(indexJs)![0];
    const errors: string[] = [];
    return {
        linkError: link => new Function(onerror).call(link),
        stylesheetLoaded: link => {
            const document = { querySelector: () => link };
            const console = { error: (message: string) => errors.push(message) };
            const stylesheetLoaded = new Function('document', 'console',
                `${declaration('reportError')}\n${declaration('stylesheetLoaded')}\nreturn stylesheetLoaded;`)(document, console);
            let settled = false;
            stylesheetLoaded().then(() => settled = true);
            return { settled: () => new Promise(resolve => setTimeout(() => resolve(settled), 10)) };
        },
        errors
    };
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

    describe('index.js', () => {

        it('starts the application once the stylesheet applies', async () => {
            const test = await createStylesheetLoadedTest();
            const link = new TestStylesheetLink('stylesheet');
            const loaded = test.stylesheetLoaded(link);
            expect(await loaded.settled()).to.be.false;

            link.sheet = {};
            link.dispatchEvent(new Event('load'));
            expect(await loaded.settled()).to.be.true;
            expect(test.errors).to.be.empty;
        });

        it('applies the stylesheet itself when its preload failed', async () => {
            const test = await createStylesheetLoadedTest();
            const link = new TestStylesheetLink('preload');
            test.linkError(link);
            const loaded = test.stylesheetLoaded(link);
            expect(link.rel).to.equal('stylesheet');
            expect(await loaded.settled()).to.be.false;

            link.sheet = {};
            link.dispatchEvent(new Event('load'));
            expect(await loaded.settled()).to.be.true;
        });

        it('starts the application without the stylesheet when it failed before index.js ran', async () => {
            const test = await createStylesheetLoadedTest();
            const link = new TestStylesheetLink('stylesheet');
            test.linkError(link);
            expect(await test.stylesheetLoaded(link).settled()).to.be.true;
            expect(test.errors).to.deep.equal(['Failed to load the stylesheet.']);
        });

        it('starts the application without the stylesheet when it fails', async () => {
            const test = await createStylesheetLoadedTest();
            const link = new TestStylesheetLink('stylesheet');
            const loaded = test.stylesheetLoaded(link);
            test.linkError(link);
            link.dispatchEvent(new Event('error'));
            expect(await loaded.settled()).to.be.true;
            expect(test.errors).to.deep.equal(['Failed to load the stylesheet.']);
        });

    });

});
