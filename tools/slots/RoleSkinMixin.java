package whiteout.slots;

import net.minecraft.client.player.AbstractClientPlayer;
import net.minecraft.resources.ResourceLocation;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;
import whiteout.RoleSkins;

// Use the same skin for the body, inventory preview and first-person arms.
// Leave the launcher profile, armour, cape and unassigned players alone.
@Mixin(value = AbstractClientPlayer.class, remap = false)
abstract class RoleSkinMixin {
    @Inject(method = "m_108560_", at = @At("HEAD"), cancellable = true)
    private void whiteout$skin(CallbackInfoReturnable<ResourceLocation> result) {
        ResourceLocation skin = RoleSkins.get(((AbstractClientPlayer)(Object)this).m_20148_());
        if (skin != null) result.setReturnValue(skin);
    }

    @Inject(method = "m_108564_", at = @At("HEAD"), cancellable = true)
    private void whiteout$model(CallbackInfoReturnable<String> result) {
        ResourceLocation skin = RoleSkins.get(((AbstractClientPlayer)(Object)this).m_20148_());
        if (skin != null) result.setReturnValue(RoleSkins.model(skin));
    }
}
