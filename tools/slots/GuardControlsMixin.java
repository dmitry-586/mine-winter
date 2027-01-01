package whiteout.slots;

import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

// Keep the renderer, charge animation, trails and catch feedback. Leave attack
// to the main hand and let WHITEOUT validate the separate hold/release action.
@Mixin(targets = "com.capshield.client.ClientForgeEvents", remap = false)
abstract class GuardControlsMixin {
    @Inject(method = "onClientTick", at = {
        @At(value = "INVOKE", target = "Lcom/capshield/client/LeftClickHandler;preTick(Lnet/minecraft/client/Minecraft;)V"),
        @At(value = "INVOKE", target = "Lcom/capshield/client/LeftClickHandler;postTick(Lnet/minecraft/client/Minecraft;)V")
    }, cancellable = true)
    private static void whiteout$skipDefaultInput(CallbackInfo ci) {
        ci.cancel();
    }

    @Inject(method = "onInteractionKey", at = @At("HEAD"), cancellable = true)
    private static void whiteout$allowAttack(CallbackInfo ci) {
        ci.cancel();
    }
}
