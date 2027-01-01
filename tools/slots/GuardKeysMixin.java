package whiteout.slots;

import net.minecraft.client.KeyMapping;
import net.minecraftforge.client.event.RegisterKeyMappingsEvent;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

// A single rebindable key. R, Z and K already belong to other equipment.
@Mixin(targets = "com.capshield.client.ClientModEvents", remap = false)
abstract class GuardKeysMixin {
    @Inject(method = "registerKeys", at = @At("HEAD"), cancellable = true)
    private static void whiteout$throwKey(RegisterKeyMappingsEvent event, CallbackInfo ci) {
        event.register(new KeyMapping("key.whiteout.shield", 88, "key.categories.gameplay"));
        ci.cancel();
    }
}
