package whiteout.slots;

import com.huaxiaosheng.spapacks.anim.graph.AnimGraph;
import com.huaxiaosheng.spapacks.anim.graph.Plan;
import com.huaxiaosheng.spapacks.animation.PlayerAnimation;
import com.huaxiaosheng.spapacks.animation.external.ExternalPose;
import com.huaxiaosheng.spapacks.client.PlayerAnimations;
import net.minecraft.client.player.AbstractClientPlayer;
import org.joml.Quaternionf;
import org.joml.Vector3f;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;
import whiteout.EquipmentPose;

@Mixin(value = PlayerAnimations.class, remap = false)
abstract class MovementMixin {
    @Redirect(method = "sample", at = @At(value = "INVOKE", target =
            "Lcom/huaxiaosheng/spapacks/animation/PlayerAnimation;sample(DLcom/huaxiaosheng/spapacks/anim/graph/Plan;Lcom/huaxiaosheng/spapacks/anim/graph/AnimGraph;[[FLcom/huaxiaosheng/spapacks/animation/external/ExternalPose;[[F[Lorg/joml/Quaternionf;[Lorg/joml/Vector3f;)V"))
    private static void whiteout$equip(PlayerAnimation rig, double time, Plan plan, AnimGraph graph,
            float[][] vanilla, ExternalPose external, float[][] palette, Quaternionf[] hands, Vector3f[] offsets,
            AbstractClientPlayer player, double t, float[][] v, ExternalPose e, float[][] p, Quaternionf[] h, Vector3f[] o) {
        // Each tracked player owns a rig. Leave any other Extra installed by SPA alone.
        var extra = ((RigAccess) (Object) rig).whiteout$extra();
        if ((extra != null && !(extra instanceof EquipmentPose)) || !EquipmentPose.controls(player, plan, external)) {
            rig.sample(time, plan, graph, vanilla, external, palette, hands, offsets);
            return;
        }
        EquipmentPose equipment = (EquipmentPose) extra;
        if (equipment == null) {
            equipment = new EquipmentPose();
            rig.extra(equipment);
        }
        equipment.sample(player, rig, time, plan, graph, vanilla, external, palette, hands, offsets);
    }
}
