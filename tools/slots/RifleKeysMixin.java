package whiteout.slots;

import com.mojang.blaze3d.platform.InputConstants;
import net.minecraft.client.KeyMapping;
import net.minecraftforge.client.event.RegisterKeyMappingsEvent;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;

// TaCZ checks the mappings even if they are absent from Controls. Disable
// unused actions before Forge reads options, keeping chat, radio and aid free.
@Mixin(targets = "com.tacz.guns.client.input.GunInputHandler", remap = false)
abstract class RifleKeysMixin {
    @Redirect(method = "registerKeyMappings", at = @At(value = "INVOKE",
        target = "Lnet/minecraftforge/client/event/RegisterKeyMappingsEvent;register(Lnet/minecraft/client/KeyMapping;)V"))
    private static void whiteout$rifleKeys(RegisterKeyMappingsEvent event, KeyMapping key) {
        switch (key.m_90860_()) {
            case "key.tacz.shoot.desc", "key.tacz.aim.desc", "key.tacz.reload.desc", "key.tacz.unload.desc" ->
                event.register(key);
            default -> key.m_90848_(InputConstants.f_84822_);
        }
    }
}
