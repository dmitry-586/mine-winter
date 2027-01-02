package whiteout;

import com.capshield.client.ClientHooks;
import com.capshield.client.ClientShieldState;
import com.capshield.item.CaptainAmericaShieldItem;
import com.huaxiaosheng.spapacks.anim.graph.AnimGraph;
import com.huaxiaosheng.spapacks.anim.graph.Plan;
import com.huaxiaosheng.spapacks.anim.pose.Poses;
import com.huaxiaosheng.spapacks.animation.PlayerAnimation;
import com.huaxiaosheng.spapacks.animation.external.ExternalPose;
import com.huaxiaosheng.spapacks.rig.LiveRig;
import com.tacz.guns.api.entity.IGunOperator;
import com.tacz.guns.api.entity.ReloadState;
import com.tacz.guns.item.ModernKineticGunItem;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.AbstractClientPlayer;
import net.minecraft.util.Mth;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.entity.HumanoidArm;
import net.minecraft.world.entity.Pose;
import net.minecraft.world.entity.vehicle.Boat;
import net.minecraft.world.item.ItemStack;
import org.joml.Matrix4f;
import org.joml.Quaternionf;
import org.joml.Vector3f;

import static com.huaxiaosheng.spapacks.animation.Pose.*;

// SPA 2.1 calls Extra synchronously after locomotion, before skinning the player and armour.
// One scratch buffer per equipped rig. Never retain the player between frames.
public final class EquipmentPose implements PlayerAnimation.Extra {
    private static final float DEG = (float) Math.PI / 180;
    private static final float UPPER = .375f, FOREARM_TO_GRIP = .25f;

    private final Matrix4f frame = new Matrix4f();
    private final Quaternionf local = new Quaternionf();
    private final Vector3f grip = new Vector3f();
    private final Vector3f rifle = new Vector3f(), head = new Vector3f(), hand = new Vector3f();
    private float step, breath, block, charge, aim, sprint;
    private double lastSample = Double.NaN;
    private LiveRig chain;
    private AbstractClientPlayer player;
    private Quaternionf[] hands;
    private boolean gun;
    private int side;

    public static boolean stowed(AbstractClientPlayer player, ItemStack stack) {
        if (!(stack.m_41720_() instanceof ModernKineticGunItem
                || stack.m_41720_() instanceof CaptainAmericaShieldItem)) return false;
        // SWIMMING includes dry crawling. A passenger has free hands even when the driver rows.
        if (player.m_20089_() != Pose.SWIMMING && !player.m_6147_()
                && !(player.m_20202_() instanceof Boat boat && boat.m_6688_() == player
                && (boat.m_38313_(0) || boat.m_38313_(1)))) return false;
        if (player.m_6117_() && player.m_21211_() == stack) return false;
        return !(stack.m_41720_() instanceof ModernKineticGunItem
                && IGunOperator.fromLivingEntity(player).getSynIsAiming());
    }

    public static boolean controls(AbstractClientPlayer player, Plan plan, ExternalPose external) {
        var main = player.m_21205_();
        boolean rifle = main.m_41720_() instanceof ModernKineticGunItem;
        var held = rifle || main.m_41720_() instanceof CaptainAmericaShieldItem ? main : player.m_21206_();
        if (!rifle && !(held.m_41720_() instanceof CaptainAmericaShieldItem)) return false;
        if (player.m_5803_() || (external != null && external.exclusive) || "glide".equals(plan.state)) return false;
        if (rifle && player.m_6117_() && player.m_7655_() == InteractionHand.OFF_HAND) return false;
        return !stowed(player, held);
    }

    public void sample(AbstractClientPlayer player, PlayerAnimation rig, double time, Plan plan, AnimGraph graph,
            float[][] vanilla, ExternalPose external, float[][] palette, Quaternionf[] hands, Vector3f[] offsets) {
        var item = player.m_21205_().m_41720_();
        boolean rifleHeld = item instanceof ModernKineticGunItem;
        boolean main = rifleHeld || item instanceof CaptainAmericaShieldItem;
        int direction = (player.m_5737_() == HumanoidArm.RIGHT) == main ? 1 : -1;
        double delta = time - lastSample;
        boolean reset = !(delta >= 0 && delta < .25) || gun != rifleHeld || side != direction;
        lastSample = time;
        gun = rifleHeld;
        side = direction;
        if (gun) {
            IGunOperator op = IGunOperator.fromLivingEntity(player);
            // Smooth the synced 20 Hz values, once per frame including shader passes.
            float blend = reset ? 1 : (float) -Math.expm1(-delta * 32);
            aim += (op.getSynAimingProgress() - aim) * blend;
            sprint += (Math.min(1, op.getSynSprintTime() / .25f) - sprint) * blend;
            if (sprint < .001f) sprint = 0;
            if (aim < .001f) aim = 0;
            step = 0;
            breath = (float) ((time / 3.2) % 1);
            for (int i = 0; i < plan.base.size(); i++) {
                var clip = plan.base.get(i);
                if (clip.phased) {
                    step = (float) (clip.time - Math.floor(clip.time));
                    break;
                }
            }
        } else if (player != Minecraft.m_91087_().f_91074_) {
            boolean blocking = player.m_6117_() && player.m_21211_().m_41720_() instanceof CaptainAmericaShieldItem;
            boolean charging = !blocking && ClientHooks.isCharging(player.m_19879_());
            block = fade(block, blocking, reset ? 1 : (float) delta * 8);
            charge = fade(charge, charging, reset ? 1 : (float) delta / .3f);
        }
        this.player = player;
        this.hands = hands;
        chain = rig.chain();
        try {
            rig.sample(time, plan, graph, vanilla, external, palette, hands, offsets);
        } finally {
            this.player = null;
            this.hands = null;
            chain = null;
        }
    }

    private static float fade(float value, boolean active, float step) {
        return active ? Math.min(1, value + step) : Math.max(0, value - step);
    }

    // Work in the moving shoulder frame. The item pivots around SPA's palm anchor.
    private void arm(float[][] pose, float yaw, float upper, float lower, float itemYaw, float itemPitch) {
        int i = side > 0 ? RIGHT_ARM : LEFT_ARM;
        Poses.resetBone(pose[i]);
        Poses.resetBone(pose[i + 1]);
        chain.controlMatrix(pose, i, frame).getUnnormalizedRotation(local);
        local.invert().rotateX(-90 * DEG).rotateY(side * yaw * DEG).rotateX(upper * DEG);
        Poses.setRotation(pose[i], local);
        Poses.setRotation(pose[i + 1], local.rotationX((lower - upper) * DEG));
        hands[side > 0 ? 0 : 1].rotationX(lower * DEG).rotateY(side * (itemYaw - yaw) * DEG).rotateX(-itemPitch * DEG);
    }

    // Two-link inverse kinematics. Follow the fore-end as the chest turns, keeping
    // the original arm lengths. During reload the support hand drops to the belt.
    private void support(float[][] pose, float yaw, float pitch, float reach, float aim, float raise) {
        int arm = side > 0 ? LEFT_ARM : RIGHT_ARM;
        int other = side > 0 ? RIGHT_ARM_LOWER : LEFT_ARM_LOWER;
        chain.controlMatrix(pose, other, frame).transformPosition(0, FOREARM_TO_GRIP, 0, grip);
        float distance = .29f - .09f * aim - .14f * raise;
        float forward = distance * (float) Math.sin(pitch * DEG);
        grip.add(side * forward * (float) Math.sin(yaw * DEG), forward * (float) Math.cos(yaw * DEG),
                -distance * (float) Math.cos(pitch * DEG));
        Poses.resetBone(pose[arm]);
        Poses.resetBone(pose[arm + 1]);
        chain.controlMatrix(pose, arm, frame).invert().transformPosition(grip);
        float length = Math.max(.18f, Math.min(UPPER + FOREARM_TO_GRIP - .001f, grip.length()));
        float angle = (float) Math.atan2(Math.hypot(grip.x, grip.z), grip.y);
        float shoulder = angle - (float) Math.acos((UPPER * UPPER + length * length - FOREARM_TO_GRIP * FOREARM_TO_GRIP)
                / (2 * UPPER * length));
        float elbow = (float) Math.acos((length * length - UPPER * UPPER - FOREARM_TO_GRIP * FOREARM_TO_GRIP)
                / (2 * UPPER * FOREARM_TO_GRIP));
        float turn = (float) Math.atan2(grip.x, grip.z);
        Poses.setRotation(pose[arm], local.rotationY(turn * (1 - reach)).rotateX(shoulder * (1 - reach)));
        Poses.setRotation(pose[arm + 1], local.rotationX(elbow * (1 - reach) + .35f * reach));
    }

    @Override public void apply(float[][] pose, double dt) {
        if (player == null) return;
        float pt = Minecraft.m_91087_().m_91296_();
        if (!gun) {
            float caught = 0;
            if (player == Minecraft.m_91087_().f_91074_) {
                charge = ClientShieldState.charge(pt);
                block = ClientShieldState.block(pt);
                caught = ClientShieldState.catchKick(pt);
            }
            arm(pose, -5 - 35 * block, 10 + 38 * block - 74 * charge + 24 * caught,
                    46 + 55 * block - 54 * charge + 26 * caught, -56 * block, 8 + 52 * block - 18 * charge);
            return;
        }

        IGunOperator op = IGunOperator.fromLivingEntity(player);
        ReloadState reload = op.getSynReloadState();
        float raise = 0, reach = 0, roll = 0;
        float sway = 0, lift = 0;
        RifleMotion motion = RifleMotion.INSTANCE;
        head.zero();
        if (motion != null && reload.getStateType().isReloadingEmpty()) {
            // TaCZ counts down feeding (2100 ms) and closing (400 ms) separately.
            float remaining = reload.getCountDown() + (reload.getStateType().isReloadFinishing() ? 0 : 400);
            float progress = 1 - remaining / 2500;
            motion.reload.sample(progress, rifle);
            motion.hand.sample(progress, hand);
            motion.look.sample(progress, head);
            raise = Math.min(1, Math.max(0, (-rifle.x - 90.5f) / 23));
            reach = Math.min(1, Math.max(0, (hand.x + 100) / 65));
            sway = rifle.y * .65f;
            roll = (rifle.z - 2.5f) * .75f;
        } else if (motion != null && sprint > aim) {
            motion.run.sample(step, rifle);
            sway = (rifle.y + 52) * .55f * sprint;
            lift = (-rifle.x - 91) * .35f * sprint;
            roll = rifle.z * sprint;
        } else if (motion != null && aim > 0) {
            motion.aim.sample(breath, rifle);
            motion.sight.sample(breath, head);
            head.mul(aim);
            sway = rifle.y * aim;
            lift = (-rifle.x - 90) * aim;
        }
        // SPA's head pitches up on positive X. Keep the eyes on the receiver.
        if (head.lengthSquared() > 0) {
            Poses.setRotation(pose[HEAD], Poses.rotation(pose[HEAD], local)
                    .rotateX(-.76f * head.x * DEG).rotateY(-side * head.y * DEG).rotateZ(side * head.z * DEG));
        }
        float pitch = player.m_5686_(pt) * (.4f + .6f * aim) * (1 - sprint) * (1 - raise);
        float turn = Mth.m_14177_(player.f_20885_ - player.f_20883_) * side * aim;
        float yaw = turn - 36 + 36 * aim - 19 * sprint + sway;
        float elevation = 72 + 18 * aim + 31 * raise - pitch + lift;
        arm(pose, -35 + 9 * aim + turn + sway, 12 + 44 * aim + 6 * raise - 10 * sprint - pitch,
                99 + 31 * aim + 14 * raise + 8 * sprint - pitch + lift, yaw, elevation);
        hands[side > 0 ? 0 : 1].rotateY(-side * roll * DEG);
        support(pose, yaw, elevation, reach, aim, raise);
    }
}
