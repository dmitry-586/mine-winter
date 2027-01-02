package whiteout.slots;

import com.huaxiaosheng.spapacks.anim.graph.ClipInfo;
import com.huaxiaosheng.spapacks.anim.graph.Plan;
import com.huaxiaosheng.spapacks.anim.signal.TickInput;
import net.minecraft.world.entity.LivingEntity;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;
import whiteout.RoleSkins;

@Mixin(targets = "com.huaxiaosheng.spapacks.client.Decisions", remap = false)
abstract class EquipmentMotionMixin {
    @Shadow @Final private TickInput tick;
    @Shadow private double lastTime;
    @Unique private int whiteout$slot = -1;
    @Unique private String whiteout$held = "";
    @Unique private double whiteout$draw = Double.NaN;
    @Shadow private Plan plan;
    @Unique private static final double WHITEOUT_STRIDES_PER_SECOND = 1.65;
    @Unique private double whiteout$time, whiteout$phase, whiteout$offset;

    // SPA advances one shared walk/run phase from distance. Limit only the excess
    // cadence at forester speeds. Keep the offset through the transition back to walking.
    @Inject(method = "update", at = @At(value = "INVOKE", target =
            "Lcom/huaxiaosheng/spapacks/client/AnimationToggles;apply(Lcom/huaxiaosheng/spapacks/anim/graph/Plan;)V"))
    private void whiteout$motion(LivingEntity entity, double now, float yaw, float pitch, ClipInfo clips,
                                 CallbackInfoReturnable<Plan> result) {
        whiteout$updateShield(now);
        double limit = (now - whiteout$time) * WHITEOUT_STRIDES_PER_SECOND;
        whiteout$time = now;
        if (!"move".equals(plan.state) || !RoleSkins.isForester(entity.m_20148_())) {
            whiteout$offset = 0;
            whiteout$phase = Double.NaN;
            return;
        }
        boolean first = true;
        for (int i = 0; i < plan.base.size(); i++) {
            var sample = plan.base.get(i);
            if (!sample.phased) continue;
            if (first) {
                double advance = sample.time - whiteout$phase;
                if (limit > 0 && advance > limit) whiteout$offset += advance - limit;
                whiteout$phase = sample.time;
                first = false;
            }
            sample.time -= whiteout$offset;
        }
    }

    // SPA also fires ITEM_DRAWN when the thrown shield refills its empty slot.
    // Other players do not sync their selected slot, only the item in their hand.
    @Unique private void whiteout$updateShield(double now) {
        if (tick.using || !"capshield:captain_america_shield".equals(tick.mainItem)) {
            whiteout$draw = Double.NaN;
        } else if (!tick.mainItem.equals(whiteout$held)) {
            boolean selected = tick.mainSlot >= 0
                    ? whiteout$slot >= 0 && tick.mainSlot != whiteout$slot
                    : !whiteout$held.isEmpty();
            whiteout$draw = selected ? now : Double.NaN;
        }
        whiteout$slot = tick.mainSlot;
        whiteout$held = tick.mainItem;
    }

    @Inject(method = "itemReveal", at = @At("HEAD"), cancellable = true)
    private void whiteout$drawShield(CallbackInfoReturnable<Float> result) {
        double age = lastTime - whiteout$draw;
        if (age >= 0 && age < .35) result.setReturnValue((float) (.12 + .88 * age / .35));
    }
}
