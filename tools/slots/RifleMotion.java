package whiteout;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.tacz.guns.item.ModernKineticGunItem;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import org.joml.Vector3f;

// Sample the bundled TaCZ tracks directly. Its full PlayerAnimator skeleton
// would also move SPA's leg and shoulder origins a second time.
final class RifleMotion {
    private static final String PATH = "/assets/tacz/custom/tacz_default_gun/assets/tacz/player_animator/rifle_default.player_animation.json";
    static final RifleMotion INSTANCE = load();
    final Track run, aim, sight, reload, hand, look;

    private RifleMotion(JsonObject clips) {
        run = new Track(clips, "run_upper", "right_arm");
        aim = new Track(clips, "aim_upper", "right_arm");
        sight = new Track(clips, "aim_upper", "head");
        reload = new Track(clips, "reload_upper", "right_arm");
        hand = new Track(clips, "reload_upper", "left_arm");
        look = new Track(clips, "reload_upper", "head");
    }

    private static RifleMotion load() {
        try (var stream = ModernKineticGunItem.class.getResourceAsStream(PATH);
             var reader = new InputStreamReader(stream, StandardCharsets.UTF_8)) {
            return new RifleMotion(JsonParser.parseReader(reader).getAsJsonObject().getAsJsonObject("animations"));
        } catch (IOException | RuntimeException e) {
            System.err.println("WHITEOUT: could not read TaCZ rifle animation: " + e);
            return null;
        }
    }

    // TaCZ's rifle rotations are ordered Catmull-Rom keys in seconds.
    static final class Track {
        private final float[] time;
        private final Vector3f[] keys;

        Track(JsonObject clips, String clip, String bone) {
            var motion = clips.getAsJsonObject(clip);
            float duration = motion.get("animation_length").getAsFloat();
            var rotations = motion.getAsJsonObject("bones").getAsJsonObject(bone).getAsJsonObject("rotation");
            time = new float[rotations.size()];
            keys = new Vector3f[time.length];
            int i = 0;
            for (var entry : rotations.entrySet()) {
                var v = entry.getValue().getAsJsonObject().getAsJsonArray("post");
                time[i] = Float.parseFloat(entry.getKey()) / duration;
                keys[i++] = new Vector3f(v.get(0).getAsFloat(), v.get(1).getAsFloat(), v.get(2).getAsFloat());
            }
        }

        void sample(float t, Vector3f out) {
            int i = 0, last = keys.length - 1;
            while (i < last && t >= time[i + 1]) i++;
            if (i == last || t <= time[i]) {
                out.set(keys[i]);
                return;
            }
            float u = (t - time[i]) / (time[i + 1] - time[i]);
            float v = 1 - u;
            out.set(keys[i]).mul(1 - .5f * u * u * (5 - 3 * u))
                    .fma(1 - .5f * v * v * (5 - 3 * v), keys[i + 1])
                    .fma(-.5f * u * v * v, keys[Math.max(i - 1, 0)])
                    .fma(-.5f * u * u * v, keys[Math.min(i + 2, last)]);
        }
    }
}
