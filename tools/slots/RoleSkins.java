package whiteout;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import net.minecraft.resources.ResourceLocation;

// Client-thread only. The server sends a profession, never a texture URL.
public final class RoleSkins {
    private static final Map<String, ResourceLocation> SKINS = Map.of(
        "whiteout:forester", new ResourceLocation("kubejs", "textures/role/forester.png"),
        "whiteout:porter", new ResourceLocation("kubejs", "textures/role/porter.png"),
        "whiteout:engineer", new ResourceLocation("kubejs", "textures/role/engineer.png"),
        "whiteout:keeper", new ResourceLocation("kubejs", "textures/role/keeper.png"));
    private static final Map<UUID, ResourceLocation> players = new HashMap<>();

    public static void set(UUID id, String role) {
        ResourceLocation skin = SKINS.get(role);
        if (skin == null) players.remove(id);
        else players.put(id, skin);
    }

    public static boolean isForester(UUID id) { return SKINS.get("whiteout:forester").equals(players.get(id)); }
    public static void clear() { players.clear(); }
    public static ResourceLocation get(UUID id) { return players.get(id); }
}
