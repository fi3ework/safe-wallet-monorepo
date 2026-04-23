// Migrated from @storybook/nextjs (webpack5) to storybook-next-rsbuild (rspack/next-rspack)
import type { StorybookConfig } from 'storybook-next-rsbuild'
import path from 'path'
import { readFileSync } from 'fs'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const packageJsonPath = path.join(__dirname, '../package.json')
const packageJson = JSON.parse(readFileSync(packageJsonPath, 'utf-8'))

process.env.NEXT_PUBLIC_APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || packageJson.version
process.env.NEXT_PUBLIC_APP_HOMEPAGE = process.env.NEXT_PUBLIC_APP_HOMEPAGE || packageJson.homepage

const config: StorybookConfig = {
  stories: ['../src/**/*.mdx', '../src/**/*.stories.@(js|jsx|mjs|ts|tsx)'],

  addons: [
    '@storybook/addon-onboarding',
    '@storybook/addon-links',
    '@chromatic-com/storybook',
    '@storybook/addon-themes',
    '@storybook/addon-designs',
    '@storybook/addon-docs',
  ],

  core: {
    disableTelemetry: true,
  },

  framework: {
    name: 'storybook-next-rsbuild',
    options: {
      image: {
        loading: 'eager',
      },
      // Disable lazy compilation: MSW's service worker intercepts lazy-chunk
      // fetches and its passthrough() throws `Failed to fetch`, stalling the
      // preview iframe indefinitely. Reproduced on both rsbuild and webpack5.
      builder: { lazyCompilation: false },
    },
  },

  rsbuildFinal: async (config) => {
    config.resolve = config.resolve || {}
    config.resolve.alias = {
      ...(config.resolve.alias || {}),
      '@/hooks/useIsOfficialHost': path.resolve(__dirname, 'mocks/useIsOfficialHost.ts'),
      'next/image': path.resolve(__dirname, 'mocks/nextImage.js'),
    }

    // `tools.rspack` is an array at this point — framework-next has already
    // pushed its Next.js bridge into it. Append rather than replace.
    // tools.rspack is an array (framework-next has pushed its bridge into it).
    // Append the user-side SVGR injector instead of replacing.
    config.tools = config.tools || {}
    const existing = config.tools.rspack
    const existingArr = Array.isArray(existing) ? existing : existing ? [existing] : []
    config.tools.rspack = [
      ...existingArr,
      (rspackConfig: any) => {
        rspackConfig.module = rspackConfig.module || {}
        rspackConfig.module.rules = rspackConfig.module.rules || []
        // Rsbuild's default SVG rule registers a catch-all `oneOf`
        // (`type: 'asset'`) that wins over any SVG rule pushed via
        // `tools.rspack`. Walk the rule tree and unshift an SVGR branch
        // into the matching SVG `oneOf` so JS/TS issuers get a React
        // component instead of a URL string.
        const svgrBranch = {
          issuer: { and: [/\.(js|ts|md)x?$/] },
          use: [
            {
              loader: '@svgr/webpack',
              options: {
                prettier: false,
                svgo: false,
                svgoConfig: {
                  plugins: [{ name: 'preset-default', params: { overrides: { removeViewBox: false } } }],
                },
                titleProp: true,
              },
            },
          ],
        }
        const inject = (rules: any[]): boolean => {
          for (const r of rules) {
            if (!r) continue
            const tests = Array.isArray(r.test) ? r.test : r.test ? [r.test] : []
            const isSvg = tests.some((t: any) => t instanceof RegExp && /\\?\.svg/i.test(t.source))
            if (isSvg && Array.isArray(r.oneOf)) {
              r.oneOf.unshift(svgrBranch)
              return true
            }
            if (Array.isArray(r.oneOf) && inject(r.oneOf)) return true
            if (Array.isArray(r.rules) && inject(r.rules)) return true
          }
          return false
        }
        if (!inject(rspackConfig.module.rules)) {
          rspackConfig.module.rules.unshift({ test: /\.svg$/i, ...svgrBranch })
        }
      },
    ]

    return config
  },

  staticDirs: ['../public'],

  env: (config) => ({
    ...config,
    NEXT_PUBLIC_HUBSPOT_CONFIG: process.env.NEXT_PUBLIC_HUBSPOT_CONFIG ?? '',
    NEXT_PUBLIC_APP_VERSION: process.env.NEXT_PUBLIC_APP_VERSION || packageJson.version,
    NEXT_PUBLIC_APP_HOMEPAGE: process.env.NEXT_PUBLIC_APP_HOMEPAGE || packageJson.homepage,
    NEXT_PUBLIC_IS_OFFICIAL_HOST: 'true',
  }),

  typescript: {
    reactDocgen: 'react-docgen',
  },
}
export default config
