# Services

One folder per service (save, audio, analytics, ads, purchases, remote config, clock, share, haptics). Each has an interface, a web implementation, a test fake and later a native implementation.

Game code gets services from the service registry and never imports an SDK directly.

Import from here with the `@services/*` alias, for example `import { x } from '@services/file'`.
