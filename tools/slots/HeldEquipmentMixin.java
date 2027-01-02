package whiteout.slots;

import com.mojang.blaze3d.vertex.PoseStack;
import net.minecraft.client.player.AbstractClientPlayer;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.entity.layers.ItemInHandLayer;
import net.minecraft.world.entity.HumanoidArm;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.item.ItemDisplayContext;
import net.minecraft.world.item.ItemStack;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import whiteout.EquipmentPose;

// Only the third-person hand layer. The item stays equipped and usable.
@Mixin(value = ItemInHandLayer.class, remap = false)
abstract class HeldEquipmentMixin {
    @Inject(method = "m_117184_", at = @At("HEAD"), cancellable = true)
    private void whiteout$freeHands(LivingEntity entity, ItemStack stack, ItemDisplayContext context,
            HumanoidArm arm, PoseStack pose, MultiBufferSource buffer, int light, CallbackInfo ci) {
        if (entity instanceof AbstractClientPlayer player && EquipmentPose.stowed(player, stack)) ci.cancel();
    }
}
