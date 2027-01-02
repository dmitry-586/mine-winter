package whiteout;

import com.mojang.blaze3d.vertex.PoseStack;
import java.util.HashMap;
import java.util.Map;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.entity.animal.Wolf;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraftforge.client.event.RenderLevelStageEvent;
import net.minecraftforge.registries.ForgeRegistries;
import org.joml.Quaternionf;

// Only equipment flags are shared. Inventories stay on the server.
public final class TrailGear {
    private static final Map<Integer, Integer> gear = new HashMap<>();
    private static final BlockState canvas = block("stripped_spruce_wood");
    private static final BlockState flap = block("stripped_dark_oak_wood");
    private static final BlockState strap = block("brown_terracotta");
    private static final BlockState buckle = block("iron_block");
    private static final BlockState boards = block("cyan_terracotta");
    private static final BlockState steel = block("polished_andesite");
    private static final BlockState felt = block("light_gray_wool");

    private static final BlockState edging = block("black_terracotta");
    private static final BlockState roll = block("white_terracotta");

    private static BlockState block(String id) {
        return ForgeRegistries.BLOCKS.getValue(new ResourceLocation("minecraft", id)).m_49966_();
    }

    public static void update(int id, int flags) {
        if (flags == 0) gear.remove(id);
        else gear.put(id, flags);
    }

    public static void clear() { gear.clear(); }
    public static boolean equipped(int id) { return gear.containsKey(id); }

    private static void box(PoseStack pose, MultiBufferSource buffers, int light, BlockState material,
            float x, float y, float z, float w, float h, float d) {
        pose.m_85836_();
        pose.m_85837_(x - w / 2, y - h / 2, z - d / 2);
        pose.m_85841_(w, h, d);
        Minecraft.m_91087_().m_91289_().m_110912_(material, pose, buffers, light, 655360);
        pose.m_85849_();
    }

    public static void render(RenderLevelStageEvent event) {
        if (gear.isEmpty() || event.getStage() != RenderLevelStageEvent.Stage.AFTER_BLOCK_ENTITIES) return;
        var game = Minecraft.m_91087_();
        var level = game.f_91073_;
        if (level == null) return;
        var eye = event.getCamera().m_90583_();
        var pose = event.getPoseStack();
        var buffers = game.m_91269_().m_110104_();
        float partial = event.getPartialTick();
        boolean rendered = false;
        for (var entry : gear.entrySet()) {
            var entity = level.m_6815_(entry.getKey());
            if (entity == null || !entity.m_6084_() || entity.m_20145_()) continue;
            var at = entity.m_20318_(partial);
            if (eye.m_82557_(at) > 1024) continue;
            int flags = entry.getValue();
            rendered = true;
            int light = game.m_91290_().m_114394_(entity, partial);
            pose.m_85836_();
            pose.m_85837_(at.f_82479_ - eye.f_82479_, at.f_82480_ - eye.f_82480_, at.f_82481_ - eye.f_82481_);
            Wolf dog = entity instanceof Wolf wolf ? wolf : null;
            float yaw = dog == null ? entity.m_5675_(partial)
                    : net.minecraft.util.Mth.m_14189_(partial, dog.f_20884_, dog.f_20883_);
            pose.m_252781_(new Quaternionf().rotateY((float) Math.toRadians(-yaw)));
            if (dog != null) {
                // Use the synchronized sitting pose, not the server's sit command.
                if (dog.m_21825_()) {
                    pose.m_85837_(0, .54, .015);
                    pose.m_252781_(new Quaternionf().rotateX(-.48f));
                } else pose.m_85837_(0, .72, -.05);
                pose.m_85841_(.62f, .8f, .8f);
                box(pose, buffers, light, felt, 0, .45f, .08f, 1.01f, .14f, .65f);
                for (int i = -1; i <= 1; i += 2) {
                    float z = .08f + .18f * i;
                    box(pose, buffers, light, strap, 0, .533f, z, 1.05f, .05f, .075f);
                    for (int side = -1; side <= 1; side += 2)
                        box(pose, buffers, light, strap, side * .50f, .35f, z, .08f, .42f, .075f);
                }
            } else pose.m_85837_(0, .38, 0);
            for (int side = -1; side <= 1; side += 2) {
                float x = side * .56f;
                if (dog == null) {
                    // Keep the cargo above the runners, on a separate side rail.
                    box(pose, buffers, light, edging, side * .52f, -.095f, -.17f, .35f, .065f, 1.24f);
                    for (int i = -1; i <= 1; i += 2)
                        box(pose, buffers, light, steel, side * .46f, -.18f, -.16f + .38f * i, .085f, .16f, .085f);
                    pose.m_85836_();
                    pose.m_85837_(0, .10, 0);
                }
                if ((flags & 1) != 0) {
                    box(pose, buffers, light, canvas, x, .01f, .08f, .24f, .37f, .49f);
                    box(pose, buffers, light, edging, x, -.16f, .08f, .25f, .045f, .50f);
                    box(pose, buffers, light, flap, x, .17f, .08f, .29f, .14f, .53f);
                    box(pose, buffers, light, flap, side * .695f, .075f, .08f, .022f, .055f, .39f);
                    if (dog == null) {
                        box(pose, buffers, light, roll, x, .34f, .08f, .20f, .23f, .59f);
                        box(pose, buffers, light, roll, x, .34f, .08f, .26f, .15f, .58f);
                    }
                    for (int i = -1; i <= 1; i += 2) {
                        float z = .08f + .18f * i;
                        box(pose, buffers, light, strap, x, .04f, z, .31f, .42f, .055f);
                        if (dog == null)
                            box(pose, buffers, light, strap, x, .35f, z, .28f, .24f, .045f);
                        box(pose, buffers, light, buckle, side * .725f, .055f, z, .03f, .05f, .069f);
                    }
                }
                if ((flags & 2) != 0) {
                    box(pose, buffers, light, boards, x, .045f, -.47f, .3f, .4f, .53f);
                    box(pose, buffers, light, steel, x, .245f, -.47f, .32f, .05f, .55f);
                    box(pose, buffers, light, strap, x, .16f, -.47f, .32f, .045f, .54f);
                    for (int i = -1; i <= 1; i += 2)
                        box(pose, buffers, light, strap, x, .06f, -.47f + .19f * i, .33f, .43f, .052f);
                    box(pose, buffers, light, buckle, side * .73f, .145f, -.47f, .035f, .11f, .09f);
                }
                if (dog == null) pose.m_85849_();
            }
            pose.m_85849_();
        }
        if (rendered) buffers.m_109911_();
    }
}
