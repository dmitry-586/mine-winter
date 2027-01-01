package whiteout.slots;

import net.minecraft.client.Minecraft;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyArg;
import org.spongepowered.asm.mixin.injection.ModifyVariable;

// On a narrow GUI, stack both readouts above the raised hydration bar.
// Leave the original HUD, its visibility options and the player's scale intact.
@Mixin(targets = "com.tacz.guns.client.gui.overlay.GunHudOverlay", remap = false)
abstract class CompactHudMixin {
    @ModifyVariable(method = "render", at = @At("HEAD"), index = 5, argsOnly = true)
    private int whiteout$ammoHeight(int height) {
        return Minecraft.m_91087_().m_91268_().m_85445_() < 450 ? height - 60 : height;
    }
}

@Mixin(targets = "dev.su5ed.somnia.ClientSleepHandler", remap = false)
abstract class FatigueHudMixin {
    @ModifyArg(method = "renderFatigueDisplay", index = 3, at = @At(value = "INVOKE",
        target = "Lnet/minecraft/client/gui/GuiGraphics;m_280056_(Lnet/minecraft/client/gui/Font;Ljava/lang/String;IIIZ)I"))
    private int whiteout$avoidHotbar(int y) {
        var window = Minecraft.m_91087_().m_91268_();
        return window.m_85445_() < 396 && y > window.m_85446_() - 24 ? y - 59 : y;
    }
}
