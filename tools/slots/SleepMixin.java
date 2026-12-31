package whiteout.slots;

import com.fireblaze.exhausted.config.Settings;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

// A hungry player in a bare shelter can have negative comfort. Treat zero
// as disabling only Exhausted's entry check. WHITEOUT still uses comfort
// for stamina recovery and the other sleep handlers still run.
@Mixin(targets = "com.fireblaze.exhausted.events.PlayerTickHandler", remap = false)
abstract class SleepMixin {
    @Inject(method = "onPlayerTrySleep", at = @At("HEAD"), cancellable = true)
    private static void whiteout$allowRest(CallbackInfo callback) {
        if (Settings.getComfortThresholdSleep() == 0) callback.cancel();
    }
}
