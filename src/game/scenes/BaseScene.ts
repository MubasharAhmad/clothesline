import {
  computeLayout,
  isTooSmall,
  type LayoutInput,
  type LayoutSpec,
  type ScreenKind,
} from '@layout/index';
import { displayChangedEvent, fitCamera, getDisplay } from '@platform/display';
import { TooSmallPanel } from '@ui/TooSmallPanel';
import { Scene } from 'phaser';
import { setTestHook } from '../debug/testHooks';
import { getGameConfig, getUrlFlags } from '../gameRegistry';

/** Registry key for the newest layout, read by the debug overlay and the layout report. */
export const layoutKey = 'layout';

/**
 * Base for every screen that follows the layout engine (RESPONSIVE.md section 4).
 * A subclass builds its objects in `create()`, then calls `startLayout()`.
 * `onLayout(spec)` runs once straight away and again after every viewport
 * change, so the scene moves its objects instead of restarting.
 */
export abstract class BaseScene extends Scene {
  /** Which kind of screen the layout engine should build. */
  protected abstract readonly screen: ScreenKind;
  private currentLayout?: LayoutSpec;
  private tooSmallPanel: TooSmallPanel | undefined;

  /** The newest layout. Only valid after `startLayout()`. */
  protected get layout(): LayoutSpec {
    if (this.currentLayout === undefined) {
      throw new Error('startLayout() has not run yet.');
    }
    return this.currentLayout;
  }

  /** The newest layout, or undefined before `startLayout()`; read by the layout report. */
  get layoutSpec(): LayoutSpec | undefined {
    return this.currentLayout;
  }

  /** True while the "make the window bigger" panel covers this scene. */
  get tooSmallShowing(): boolean {
    return this.tooSmallPanel?.visible === true;
  }

  /** Render scale for text and other objects that keep their own resolution. */
  protected get renderScale(): number {
    return getDisplay(this.game).renderScale;
  }

  /** Places every object for the given layout. Called on start and on every viewport change. */
  protected abstract onLayout(spec: LayoutSpec): void;

  /** Lays the scene out now and on every later viewport change, until the scene shuts down. */
  protected startLayout(): void {
    this.tooSmallPanel = undefined;
    this.relayout();
    this.game.events.on(displayChangedEvent, this.relayout);
    this.events.once('shutdown', () => this.game.events.off(displayChangedEvent, this.relayout));
  }

  /** Runs the layout again, for example after a settings change. */
  protected readonly relayout = (): void => {
    const display = getDisplay(this.game);
    fitCamera(this.cameras.main, display);
    const config = getGameConfig(this);
    const spec = this.layoutFor(this.screen);
    this.currentLayout = spec;
    this.registry.set(layoutKey, spec);
    this.onLayout(spec);
    this.checkSize(
      spec,
      isTooSmall(display.cssWidth, display.cssHeight, config.display.minViewport),
    );
  };

  /** Extra layout input for this screen (the gameplay screen asks for a rack column). */
  protected layoutExtras(): Partial<LayoutInput> {
    return {};
  }

  /** A layout for the current viewport and settings, for this or another kind of screen (a popup). */
  protected layoutFor(screen: ScreenKind): LayoutSpec {
    const display = getDisplay(this.game);
    const flags = getUrlFlags(this);
    return computeLayout(
      {
        width: display.cssWidth,
        height: display.cssHeight,
        insets: display.insets,
        leftHanded: flags.leftHanded === true,
        largeText: flags.largeText === true,
        screen,
        ...this.layoutExtras(),
      },
      getGameConfig(this).layout,
    );
  }

  /** Pauses behind the "make the window bigger" panel while the viewport is too small. */
  private checkSize(spec: LayoutSpec, tooSmall: boolean): void {
    if (tooSmall) {
      this.tooSmallPanel ??= new TooSmallPanel(this, getGameConfig(this).display.ui);
      this.tooSmallPanel.show(spec.viewport, this.renderScale);
      if (!this.scene.isPaused()) this.scene.pause();
    } else {
      this.tooSmallPanel?.hide();
      if (this.scene.isPaused()) this.scene.resume();
    }
    const panel = this.tooSmallPanel;
    setTestHook('tooSmall', {
      visible: () => panel?.visible === true,
      text: () => panel?.text ?? '',
      paused: () => this.scene.isPaused(),
    });
  }
}
