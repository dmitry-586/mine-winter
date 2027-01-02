package whiteout.slots;

import net.minecraft.resources.ResourceLocation;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;

// TaCZ renders its bare registry stacks without GunId / AmmoId / AttachmentId
// using Minecraft's missing-texture checkerboard. Only replace that fallback.
@Mixin(targets = {
    "com.tacz.guns.client.renderer.item.GunItemRendererWrapper",
    "com.tacz.guns.client.renderer.item.AmmoItemRenderer",
    "com.tacz.guns.client.renderer.item.AttachmentItemRenderer"
}, remap = false)
abstract class RifleIconMixin {
    @Redirect(method = {"lambda$renderByItem$1", "lambda$renderByItem$7"},
        at = @At(value = "INVOKE", target = "Lnet/minecraft/client/renderer/texture/MissingTextureAtlasSprite;m_118071_()Lnet/minecraft/resources/ResourceLocation;"))
    private static ResourceLocation whiteout$unknownPart() {
        return new ResourceLocation("kubejs", "textures/item/unknown_part.png");
    }
}
